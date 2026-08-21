import { Router, type IRouter } from "express";
import healthRouter from "./health";
import screeningRouter from "./screening";

const router: IRouter = Router();

router.use(healthRouter);
router.use(screeningRouter);

export default router;
