// utils/createAuditLog.js

const AuditLog = require("../models/AuditLog");

const createAuditLog = async ({
  userId,
  action,
  entityType,
  entityId,
  description,
  metadata = {},
  ipAddress,
}) => {
  return AuditLog.create({
    userId: userId || null,
    action,
    entityType,
    entityId,
    description,
    metadata,
    ipAddress,
  });
};

module.exports = createAuditLog;