// Transfer's screens, fake and session hooks. Its fake reads the strength fake's sessions (transfer -> strength).
import { TransferRoute } from '../../../apps/web/src/app/screens-transfer.tsx';
import { transferSession } from '../../../apps/web/src/app/session-transfer.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { addModule } from '../registry.tsx';

addModule({
  parts: { TransferRoute },
  data: (data) => {
    const strength = data.strength ?? fakeStrength();
    return { strength, transfer: fakeTransfer(strength) };
  },
  hooks: [transferSession],
});
