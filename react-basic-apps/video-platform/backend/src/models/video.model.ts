import { Schema, model } from 'mongoose';

export type VideoStatus = 'uploaded' | 'processing' | 'processed' | 'failed' | 'flagged';

import { Types } from 'mongoose';

export interface IVideo {
  title?: string;
  filename: string;
  key: string; // storage key
  url: string;
  owner: Types.ObjectId | string; // user id
  organization: Types.ObjectId | string; // org id
  status: VideoStatus;
  size: number;
  metadata?: any;
  progress?: number;
  safety?: 'unknown' | 'safe' | 'flagged';
  thumbnail?: string;
  hls?: { master?: string; variants?: Array<any> };
  createdAt?: Date;
}

const VideoSchema = new Schema<IVideo>({
  title: { type: String },
  filename: { type: String, required: true },
  key: { type: String, required: true, unique: true },
  url: { type: String, required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  organization: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
  status: { type: String, enum: ['uploaded','processing','processed','failed','flagged'], default: 'uploaded' },
  size: { type: Number, required: true },
  metadata: { type: Schema.Types.Mixed },
  progress: { type: Number, default: 0 },
  safety: { type: String, enum: ['unknown','safe','flagged'], default: 'unknown' }
  ,thumbnail: { type: String },
  hls: {
    master: { type: String },
    variants: [{ bandwidth: Number, resolution: String, uri: String }]
  }
}, { timestamps: true });

VideoSchema.index({ organization: 1 });

export const Video = model<IVideo>('Video', VideoSchema);
