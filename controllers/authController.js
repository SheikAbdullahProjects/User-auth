import bcrypt from "bcryptjs";
import { pool } from "../config/db.js";
import { generateTokenAndCookie } from "../utils/generateTokenAndCookie.js";
import transporter from "../config/nodeMailer.js";

export const register = async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must have length of 8",
      });
    }

    const [existingUser] = await pool.query(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );
    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: "User already exists",
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await pool.query(
      "INSERT INTO users(username, email, password) VALUES(?, ?, ?)",
      [username, email, hashedPassword]
    );
    generateTokenAndCookie(res, result.insertId);

    const mailOptions = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: "Welcome to User Authentication",
      text: `Welcome to out platform. You account has been created with email : ${email}`,
    };
    await transporter.sendMail(mailOptions);

    res.status(201).json({
      success: true,
      message: "User created successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must have length of 8",
      });
    }
    const [user] = await pool.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    if (user.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    const isMatch = await bcrypt.compare(password, user[0].password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,

        message: "Invalid email or password",
      });
    }
    const { password : pwd, ...userAcc } = user[0];
    generateTokenAndCookie(res, user[0].id);
    res.status(200).json({
      success: true,
      message: "User logged-in successfully",
      user: userAcc
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const logout = async (req, res) => {
  try {
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
    });
    res.status(200).json({
      success: true,
      message: "User logged-out successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const sendVerifyOtp = async (req, res) => {
  try {
    const { id } = req.user;
    const [user] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
    if (user.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (user[0].isVerified) {
      res.status(400).json({
        success: false,
        message: "Account already verified",
      });
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await pool.query(
      "UPDATE users SET verifyOpt = ?, verifyOptExpireAt = ? WHERE id = ?",
      [otp, expiresAt, id]
    );

    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: user[0].email,
      subject: "Account Verification OTP",
      text: `Your OTP is ${otp}. Verify your account using this OTP.`,
    };
    await transporter.sendMail(mailOption);
    res.status(200).json({
      success: true,
      message: "Verification OTP sent on email",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { otp } = req.body;
    const { id } = req.user;
    if (!id || !otp) {
      res.status(400).json({
        success: false,
        message: "Missing details",
      });
    }

    const [userAcc] = await pool.query("SELECT * FROM users WHERE id = ?", [
      id,
    ]);
    const user = userAcc[0];
    if (user.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    if (!user.verifyOpt || user.verifyOpt !== otp) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }
    if (user.verifyOptExpireAt < Date.now()) {
      return res.status(400).json({
        success: false,
        message: "OTP expired",
      });
    }
    await pool.query(
      "UPDATE users SET verifyOpt = ?, verifyOptExpireAt = ?, is_verified = ? WHERE id = ?",
      ["", null, 1, id]
    );
    res.status(200).json({
      success: true,
      message: "Account verified successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const isAuthenticated = async (req, res) => {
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
      message: error.message || "Internal server error",
    });
  }
};

export const sendResetOtp = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Provide valid email",
      });
    }
    const [userExisting] = await pool.query(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );
    if (userExisting.length === 0) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await pool.query(
      "UPDATE users SET resetOpt = ?, resetOptExpireAt = ? WHERE email = ?",
      [otp, expiresAt, email]
    );

    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: userExisting[0].email,
      subject: "Password Reset OTP",
      text: `Your OTP for reset your password is ${otp}. reset your password using this OTP.`,
    };
    await transporter.sendMail(mailOption);
    res.status(200).json({
      success: true,
      message: "Reset OTP sent on email",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Fill all the fields",
      });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must have length of 8",
      });
    }

    const [userExisting] = await pool.query(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );
    if (userExisting.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    const user = userExisting[0];

    if (otp === "" || user.resetOpt !== otp) {
      return res.status(401).json({
        success: false,
        message: "Invalid Otp",
      });
    }
    if (user.resetOptExpireAt < Date.now()) {
      return res.status(401).json({
        success: false,
        message: "Otp expired",
      });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await pool.query(
      "UPDATE users SET password = ?, resetOpt = ?, resetOptExpireAt =? WHERE email = ?",
      [hashedPassword, "", null, email]
    );

    res.status(200).json({
      success: true,
      message: "Password was reseted",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};
