
const emitEvent = (req, event, data = {}) => {
  const io = req.app.get("io");

  if (!io) return;

  io.emit(event, data);
};

module.exports = emitEvent;
