export type PublicChild = {
  id: string;
  childName: string;
  guardianName: string;
};

export abstract class PublicChildResolver {
  abstract resolveActiveToken(token: string): Promise<PublicChild | null>;
}
