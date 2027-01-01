/** Sent to each page that connects, and to all of them after main deleted the data of the built-in browser or could not. */
export interface IpcBuiltInBrowserData {
  name: "MAIN->CLIENT::built-in-browser-data";
  /** `isLeft` is whether the user turned that browser off and main could not delete what its pages stored. */
  payload: { isLeft: boolean };
}
