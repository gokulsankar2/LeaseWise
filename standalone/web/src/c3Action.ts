/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * apiCall — the standalone (non-C3) replacement for the original C3 Code
 * `c3Call` bridge. It keeps the EXACT SAME function signature and envelope
 * shape (`{ thisArg, args, kwargs }` posted to `/api/<TypeName>/<actionName>`)
 * so every page in this app (copied from the C3 version) works completely
 * unchanged — only this file and the server behind it are different.
 *
 * The standalone Express server (see `../server`) implements a dispatch
 * table keyed by `(typeName, actionName)` that mirrors every backend method
 * the original C3 app exposed (see `server/src/routes/router.ts`).
 *
 * @example
 * // Static: MyType.fetch({ limit: 10 }) returns { objs, count }
 * await c3Call('MyType', 'fetch', null, [{ limit: 10 }]);
 * // Member: MyType.make({ id: 'abc' }).get(), where the instance is the receiver
 * await c3Call('MyType', 'get', { id: 'abc' }, ['this']);
 *
 * @param typeName   The entity/service name (e.g. 'LwListing')
 * @param actionName The action to invoke (e.g. 'fetch')
 * @param thisArg    The instance for member functions, `null`/`undefined` for static functions
 * @param args       Positional arguments array (optional)
 * @param kwargs     Named arguments object (optional)
 * @returns Whatever the server action returns
 */
export async function c3Call(
  typeName: string,
  actionName: string,
  thisArg?: any,
  args?: any[],
  kwargs?: Record<string, any>
): Promise<any> {
  const url = `/api/${typeName}/${actionName}`;
  const envelope: Record<string, any> = {
    thisArg: thisArg ?? null,
    args: args ?? [],
  };
  if (kwargs && Object.keys(kwargs).length > 0) {
    envelope.kwargs = kwargs;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(envelope),
  });

  if (response.status === 204) {
    return null;
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = (data && typeof data.message === 'string' && data.message) || `Request failed with status code ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export default c3Call;
