import {useState, type ReactNode} from 'react';
import {useAuth} from '../lib/auth';
import {PhotoEditorDrawer} from './PhotoEditorDrawer';
import type {ImageMetadataDTO, TinyUserDTO} from '../types';
import {MediaDrawer, type MediaLightboxProps} from './MediaDrawer';

export {downloadMedia} from '../lib/downloadMedia';
export type {MediaLightboxItem} from './MediaDrawer';

export function MediaLightbox({editablePhotos, ...props}: MediaLightboxProps & {editablePhotos?: boolean}) {
  const {session} = useAuth();
  const scope = session && `${session.user.space_id}:${session.user.user_id}`;
  const [copy, setCopy] = useState<{files: File[]; scope: string}>();
  const editable = (editablePhotos || props.chatPreview || props.companion) && !props.fixedFitImage;
  if (copy && copy.scope === scope && editable) {
    return <PhotoEditorDrawer files={copy.files} copyScope={copy.scope} allowFlash={false}
      omitMetadataByDefault onClose={() => setCopy(undefined)} />;
  }
  return <MediaDrawer {...props} onEditPhoto={editable && scope ? file => setCopy({files: [file], scope}) : undefined} />;
}

export function ImageLightbox({
  index, uris, altPrefix, details = [], metadata = [], owner, sharedDetail,
  downloadLabels = [], posterUris = [], fileNamePrefix, referrerPolicy, onClose, onIndexChange, forwardLink,
}: {
  index: number;
  uris: string[];
  altPrefix?: string;
  details?: ReactNode[];
  metadata?: Array<ImageMetadataDTO | null | undefined>;
  owner?: TinyUserDTO | null;
  sharedDetail?: ReactNode;
  downloadLabels?: string[];
  posterUris?: Array<string | null | undefined>;
  fileNamePrefix?: string;
  referrerPolicy?: 'no-referrer';
  forwardLink?: string;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}) {
  return <MediaDrawer altPrefix={altPrefix} fileNamePrefix={fileNamePrefix} index={index}
    items={uris.map((uri, position) => ({uri, kind: 'image', posterUri: posterUris[position], imageMetadata: metadata[position],
      owner, detail: details[position], downloadLabel: downloadLabels[position], referrerPolicy}))}
    onClose={onClose} onIndexChange={onIndexChange} sharedDetail={sharedDetail} forwardLink={forwardLink} />;
}
