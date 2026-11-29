import { SetMetadata } from '@nestjs/common';

export const PUBLIC_ENDPOINT = 'internalPublicEndpoint';
export const PublicEndpoint = () => SetMetadata(PUBLIC_ENDPOINT, true);
