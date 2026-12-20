// Entry point; the VMArea redirect import must stay first.
import "./vmarea";

import { restoreOnlyRun } from "./restoreImpl";

restoreOnlyRun(true);
