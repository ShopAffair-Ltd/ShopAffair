import { z } from 'zod';

export const userControlSchema = z.object({
  action: z.enum([
    'freeze_account',
    'unfreeze_account',
    'freeze_transfers',
    'unfreeze_transfers',
    'freeze_withdrawals',
    'unfreeze_withdrawals'
  ]),
  reason: z.string().trim().max(500).optional()
});

export type UserControlInput = z.infer<typeof userControlSchema>;
