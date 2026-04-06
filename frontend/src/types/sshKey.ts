export interface SSHKey {
  id: string
  name: string
  publicKey: string
  createdAt: string
}

export interface AddSSHKeyRequest {
  name: string
  publicKey: string
}
