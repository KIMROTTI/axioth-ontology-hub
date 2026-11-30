// N3.js 2.x에는 타입 선언이 없어, 실험실에서 쓰는 부분만 선언한다.
declare module 'n3' {
  export type N3Term = { termType: string; value: string; language?: string; datatype?: { value: string } };
  export type N3Quad = { subject: N3Term; predicate: N3Term; object: N3Term; graph: N3Term };
  export class Parser {
    constructor(options?: { baseIRI?: string; format?: string });
    parse(input: string): N3Quad[];
    parse(input: string, callback: (error: Error | null, quad: N3Quad | null, prefixes?: Record<string, string>) => void): void;
  }
  export class Store {
    constructor(quads?: N3Quad[]);
    size: number;
    getQuads(s: N3Term | null, p: N3Term | null, o: N3Term | null, g: N3Term | null): N3Quad[];
  }
  export class Writer {
    constructor(options?: { format?: string; prefixes?: Record<string, string> });
    addQuads(quads: N3Quad[]): void;
    end(callback: (error: Error | null, result: string) => void): void;
  }
  export const DataFactory: {
    namedNode(iri: string): N3Term;
    literal(value: string, languageOrDatatype?: string | N3Term): N3Term;
    quad(s: N3Term, p: N3Term, o: N3Term): N3Quad;
  };
}
