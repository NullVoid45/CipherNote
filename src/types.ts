export interface Attachment {
  id: string;
  type: 'image' | 'audio' | 'video';
  url: string;
  name: string;
}

export interface Note {
  id: string;
  title: string;
  content: string; // Store encrypted standard text or plain text
  isEncrypted: boolean; // Toggled ON indicates that content is the Morse representation of the ciphered text
  cipheredText: string; // Hidden ciphertext for the note
  folderId: string; // ID of the folder it belongs to
  tags: string[]; // List of categories/tags
  updatedAt: number;
  createdAt: number;
  attachments: Attachment[];
  isBackedUp?: boolean; // Google Drive backup state
  isArchived?: boolean; // Archived notes don't show up in all unless specified
}

export interface Folder {
  id: string;
  name: string;
  icon?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  cipherKey: string;
  authMethod: 'pin' | 'password' | 'faceid' | 'fingerprint';
  pinCode: string;
  passwordString: string;
  isLocked: boolean;
  biometricsEnabled?: boolean;
  faceIdEnabled?: boolean;
}
