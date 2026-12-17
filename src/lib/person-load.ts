import type { PersonDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { notFoundIfUnqueryable, orNotFound } from "$lib/page-load";
import { personMeta } from "$lib/person-meta";
import { linkResolver } from "$lib/prismicio";

/** The minimal client surface the loader needs (see PageClient). */
export type PersonClient = {
  getByUID(type: "person", uid: string): Promise<PersonDocument>;
};

/** Load one `person` document and the layout's head payload for it, the bio's
 *  document links resolved (see withDocumentLinks). A miss is a 404; anything
 *  else stays loud (see orNotFound). */
export async function loadPerson(client: PersonClient, uid: string, url: URL) {
  notFoundIfUnqueryable(uid);
  const person = withDocumentLinks(await orNotFound(client.getByUID("person", uid)), linkResolver);
  return { person, ...personMeta(person, url) };
}
