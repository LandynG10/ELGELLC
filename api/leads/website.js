// Same public intake as /api/lead. The site contact form posts here;
// keep both paths on one handler so they can never drift.
export { default } from "../lead.js";
