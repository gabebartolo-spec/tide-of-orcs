/** Playwright session start: aborts the e2e run unless every web server and every project's baseURL is a loopback origin and
 *  no project loads a saved storage state (each test gets a fresh, empty browser context). Reads the resolved config. */
import type { FullConfig } from '@playwright/test';
import { assertLocalTargets, e2eTargets } from '../helpers/safety';

export default function setup(config: FullConfig): void {
  assertLocalTargets(e2eTargets({ projects: config.projects, webServer: config.webServer }));
}
