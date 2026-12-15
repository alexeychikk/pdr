declare module 'virtual:pdr-course-outline' {
  /** Lesson ids and titles of each module, by module id. */
  const outline: Readonly<Record<string, readonly { id: string; title: string }[]>>;
  export default outline;
}

declare module 'virtual:pdr-rules-index' {
  /** Table of contents of the rules, ascending by section number. */
  const index: readonly {
    number: number;
    title: string;
    kind: import('./schema').RulesSection['kind'];
    pointCount: number;
  }[];
  export default index;
}

declare module 'virtual:pdr-catalog-index' {
  /** The sign and marking catalogs without `description` / `explanation`. */
  const index: {
    signs: import('./schema').SignsIndex;
    markings: import('./schema').MarkingsIndex;
  };
  export default index;
}

declare module 'virtual:pdr-catalog-texts' {
  /** `description` / `explanation` of every sign and marking, by ref (`sign:2.1`, `mark:1.1`). */
  const texts: Readonly<Record<string, import('./schema').CatalogText>>;
  export default texts;
}

declare module 'virtual:pdr-content-index' {
  const index: {
    /** Ids of the cards, questions and exam questions of each module, by module id. */
    modules: Readonly<Record<string, import('./contentIndex').ModuleItems>>;
    glossaryTermIds: readonly string[];
  };
  export default index;
}

declare module 'virtual:pdr-commons-images' {
  /** Upload path (`a/ab/File_name.jpg`) and original size of every Commons image, by file title. */
  const images: Readonly<Record<string, import('./commonsUrls').CommonsImageFile>>;
  export default images;
}
