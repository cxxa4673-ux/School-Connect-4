export interface ChannelReadRow {
  readonly channel_id: string;
  readonly last_read_at: string | null;
}

export interface SaveChannelReadParams {
  readonly userId: string;
  readonly channelId: string;
  readonly readAtIso?: string;
}
