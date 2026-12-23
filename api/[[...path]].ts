import { handle } from "hono/vercel";
import { app } from "../apps/resolver/src/app.js";

export default handle(app);
