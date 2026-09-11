type TelegramRecipientDeliveryOptions = {
  chatIds: string[];
  deliveredRecipientKeys?: string[];
  recipientKey: (chatId: string) => Promise<string>;
  send: (chatId: string) => Promise<void>;
  checkpoint: (deliveredRecipientKeys: string[]) => Promise<void>;
};

export async function deliverTelegramRecipients(options: TelegramRecipientDeliveryOptions) {
  const delivered = new Set(options.deliveredRecipientKeys || []);
  const chatIds = [...new Set(options.chatIds.map((chatId) => chatId.trim()).filter(Boolean))];

  for (const chatId of chatIds) {
    const key = await options.recipientKey(chatId);
    if (delivered.has(key)) continue;

    await options.send(chatId);
    delivered.add(key);
    await options.checkpoint([...delivered]);
  }

  return [...delivered];
}
