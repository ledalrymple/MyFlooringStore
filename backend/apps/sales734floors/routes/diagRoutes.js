const express = require('express');
const { resolveHost } = require('../../../hostRouter');

const router = express.Router();

router.get('/host', (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    process: {
      pid: process.pid,
      nodeEnv: process.env.NODE_ENV,
      port: process.env.PORT,
    },
    reqHostname: req.hostname,
    headerHost: req.headers?.host,
    xForwardedHost: req.headers?.['x-forwarded-host'],
    xOriginalHost: req.headers?.['x-original-host'],
    xForwardedProto: req.headers?.['x-forwarded-proto'],
    xForwardedFor: req.headers?.['x-forwarded-for'],
    remoteAddress: req.socket?.remoteAddress,
    resolvedHost: resolveHost(req),
  });
});

module.exports = router;
