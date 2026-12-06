const authorizeRoles = (...allowedRoles) => {
 
    return (req, res, next) => {
      
    // Checking user is allowed to do access or not
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to perform this action"
      });
    }
    next();
  };
};

module.exports = { authorizeRoles };
