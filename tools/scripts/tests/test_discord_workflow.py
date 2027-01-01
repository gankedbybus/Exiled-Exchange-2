import json
import os
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path

from test_ci_workflow import Expression
from test_workflows import WORKFLOWS, blocks, jobs_of, steps

ADDRESSES = {
    "DISCORD_RELEASES_WEBHOOK": "https://discord.test/releases",
    "DISCORD_PRERELEASES_WEBHOOK": "https://discord.test/pre-releases",
}
JQ = """
import json, sys
_, option, query, path = sys.argv
with open(path) as file:
    print(json.dumps(json.load(file)[query.removeprefix(".")]))
"""
CURL = """
import sys
print("sent", sys.argv[sys.argv.index("--data") + 1].rpartition("/")[2], "to", sys.argv[-1])
"""


class EventsTest(unittest.TestCase):
    def posts(self, events: list[str], *, prerelease: bool) -> int:
        """Returns how many posts GitHub's events for one release cause."""
        text = (WORKFLOWS / "discord.yml").read_text(encoding="utf-8")
        types = blocks(blocks(blocks(text)["on"])["release"])["types"].strip("[]").split(", ")
        condition = blocks(jobs_of("discord.yml")["post"])["if"]
        names = {"github.event.release.prerelease": prerelease}
        started = [event for event in events if event in types]
        return sum(bool(Expression(condition, {**names, "github.event.action": event}).value()) for event in started)

    def test_each_release_is_posted_once(self) -> None:
        self.assertEqual(self.posts(["published", "released"], prerelease=False), 1)

    def test_each_pre_release_is_posted_once(self) -> None:
        self.assertEqual(self.posts(["published"], prerelease=True), 1)
        self.assertEqual(self.posts(["created", "published", "prereleased"], prerelease=True), 1)

    def test_a_pre_release_that_becomes_a_release_is_posted_again(self) -> None:
        self.assertEqual(self.posts(["edited", "released"], prerelease=False), 1)

    def test_a_run_by_hand_posts(self) -> None:
        condition = blocks(jobs_of("discord.yml")["post"])["if"]
        self.assertTrue(Expression(condition, {}).value())


@unittest.skipIf(sys.platform == "win32", "the step runs in bash on Linux")
class ChannelTest(unittest.TestCase):
    def send(self, *, prerelease: bool, missing: str = "") -> tuple[int, str]:
        """Runs the step that sends the post, with stand-ins for curl and jq and without the secret ``missing``."""
        step = steps(jobs_of("discord.yml")["post"])[-1]
        given = {name for name in blocks(step["env"]) if name != missing}
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "release.json").write_text(json.dumps({"prerelease": prerelease}), encoding="utf-8")
            for name, code in (("jq", JQ), ("curl", CURL)):
                (root / name).write_text(f"#!{sys.executable}\n{code}", encoding="utf-8")
                (root / name).chmod(0o755)
            env = {name: address if name in given else "" for name, address in ADDRESSES.items()}
            env |= {"PATH": f"{root}:{os.environ['PATH']}", "RUNNER_TEMP": str(root)}
            command = ["bash", "-e", "-c", textwrap.dedent(step["run"])]
            ran = subprocess.run(command, env=env, capture_output=True, text=True, check=False)  # noqa: S603 the script is the workflow's
            return ran.returncode, (ran.stdout + ran.stderr).strip()

    def test_a_release_and_a_pre_release_have_their_own_channel(self) -> None:
        for prerelease, channel in ((False, "releases"), (True, "pre-releases")):
            with self.subTest(channel):
                sent = f"sent post.json to https://discord.test/{channel}?with_components=true"
                self.assertEqual(self.send(prerelease=prerelease), (0, sent))

    def test_a_missing_address_fails_and_sends_nothing(self) -> None:
        for prerelease, secret in ((False, "DISCORD_RELEASES_WEBHOOK"), (True, "DISCORD_PRERELEASES_WEBHOOK")):
            with self.subTest(secret):
                code, output = self.send(prerelease=prerelease, missing=secret)
                self.assertEqual((code, output), (1, f"The secret {secret} is not set"))


if __name__ == "__main__":
    unittest.main()
