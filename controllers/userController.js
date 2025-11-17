import { pool } from "../config/db.js";

export const getUserProfile = async (req, res) => {
  try {
    const { id } = req.user;
    const [userAcc] = await pool.query("SELECT * FROM users WHERE id = ?", [
      id,
    ]);
    if (userAcc.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    const { password, ...user } = userAcc[0];
    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal Server Error",
    });
  }
};
