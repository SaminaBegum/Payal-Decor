const managerOnly = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Please authenticate first",
    });
  }

  const userRole = String(req.user.role || "")
    .trim()
    .toLowerCase();

  if (userRole !== "manager") {
    return res.status(403).json({
      success: false,
      message: "Manager access only",
    });
  }

  return next();
};

module.exports = managerOnly;
