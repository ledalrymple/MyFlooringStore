const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { isValidObjectId } = require("../utils/validationUtils");

const userProtect = async (req, res, next) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      // Just return 401 so the client can manage removing the token cookie if needed.
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: "Not authorized" });
    }

    if (!decoded?.id || !isValidObjectId(decoded.id)) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: "Not authorized" });
    }

    req.user = user;
    next();
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.error("userProtect error:", err);
    }
    res.status(401).json({ message: "Not authorized" });
  }
};

module.exports = userProtect;
