// Print spans to the console unless another exporter is chosen via env var
process.env.OTEL_TRACES_EXPORTER = process.env.OTEL_TRACES_EXPORTER || 'console';

const { NodeSDK } = require('@opentelemetry/sdk-node');
const { HttpInstrumentation } = require('@opentelemetry/instrumentation-http');
const { ExpressInstrumentation } = require('@opentelemetry/instrumentation-express');

new NodeSDK({
  serviceName: 'chaosgotchi',
  instrumentations: [
    new HttpInstrumentation({
      ignoreIncomingRequestHook: (req) => ['/health', '/metrics'].includes(req.url),
    }),
    new ExpressInstrumentation(),
  ],
}).start();