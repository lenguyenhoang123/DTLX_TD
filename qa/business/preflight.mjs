// Local checks only. Never send traffic or credentials to an unknown listener.
import net from 'node:net';
import { schoolRoles } from '../../tests/unit/auth/customer-school-reference.ts';

function available(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)));
  });
}

const suppliedRoles = schoolRoles.filter(({ role }) => Boolean(process.env['DTLX_QA_PASSWORD_' + role]));
console.log(JSON.stringify({
  available: { fe5174: await available(5174), be8082: await available(8082) },
  credentialsPresent: suppliedRoles.length,
  credentialsRequired: schoolRoles.length,
  scratchAttestationPresent: process.env.DTLX_QA_SCRATCH_CONFIRMED === '1',
  liveE2EEnabled: process.env.E2E === '1',
  note: 'The BE chooses and verifies a private PostgreSQL port. Free ports alone do not prove isolation.',
}));
