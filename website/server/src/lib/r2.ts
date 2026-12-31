import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config/env';

let r2Client: S3Client | null = null;

export function isR2Configured(): boolean {
  const { accountId, accessKeyId, secretAccessKey, bucketName } = config.r2;
  return Boolean(accountId && accessKeyId && secretAccessKey && bucketName);
}

export function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new Error('Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.');
  }
  if (!r2Client) {
    r2Client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.r2.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.r2.accessKeyId,
        secretAccessKey: config.r2.secretAccessKey,
      },
    });
  }
  return r2Client;
}

export async function createPresignedPutUrl(
  r2Key: string,
  mimeType: string,
  expiresInSeconds: number = 60,
): Promise<string> {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: config.r2.bucketName,
    Key: r2Key,
    ContentType: mimeType,
    IfNoneMatch: '*',
  });
  return getSignedUrl(client, command, {
    expiresIn: expiresInSeconds,
    signableHeaders: new Set(['content-type', 'if-none-match']),
  });
}

export async function createPresignedGetUrl(
  r2Key: string,
  expiresInSeconds: number = 300,
): Promise<string> {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: config.r2.bucketName,
    Key: r2Key,
  });
  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
}

export async function headR2Object(r2Key: string): Promise<{ exists: boolean; contentLength: number }> {
  const client = getR2Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: config.r2.bucketName,
        Key: r2Key,
      }),
    );
    return {
      exists: true,
      contentLength: Number(res.ContentLength ?? 0),
    };
  } catch (err: any) {
    if (err?.name === 'NotFound' || err?.$metadata?.httpStatusCode === 404) {
      return { exists: false, contentLength: 0 };
    }
    throw err;
  }
}

export async function deleteR2Object(r2Key: string): Promise<void> {
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.r2.bucketName,
      Key: r2Key,
    }),
    { abortSignal: AbortSignal.timeout(3_000) },
  );
}
