import jwt from "jsonwebtoken";

export const generateTokenAndCookie = (res, id) => {
  try {
    const token = jwt.sign({ id }, process.env.SECRET_KEY, { expiresIn: "7d" });
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  } catch (error) {
    console.log(error.message);
  }
};
