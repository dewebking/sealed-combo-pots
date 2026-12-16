import { handle } from "hono/vercel";
import { app } from "../apps/resolver/src/app.ts";

export default handle(app);
