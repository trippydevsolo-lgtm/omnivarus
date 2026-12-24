/**
 * One shared per-account cap for every path that can add an untracked repository: "Add repo"
 * and the Q-Day scanner both count against it, so the scanner is not a way around the cap.
 */
import { createAddLimit } from "./add-limit";

export const allowRepoAdd = createAddLimit();
