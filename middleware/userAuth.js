import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

export const userAuth = async (req, res, next) => {
  try {
    const { token } = req.cookies;
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not Authorized, Login again",
      });
    }
    const decoded = jwt.verify(token, process.env.SECRET_KEY);

    if (!decoded || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
      });
    }

    const [userAcc] = await pool.query("SELECT * FROM users WHERE id = ?", [
      decoded.id,
    ]);

    if (userAcc.length === 0) {
      res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const { password, ...user } = userAcc[0];

    req.user = user;
    next();
  } catch (error) {
    res.status(500).json({
      success: true,
      message: error.message,
    });
  }
};
