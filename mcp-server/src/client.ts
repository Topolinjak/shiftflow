export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Credentials = {
  baseUrl: string;
  email: string;
  password: string;
};

// Odjemalec za API ShiftFlow: prijavi se z računom agenta in ob poteku
// žetona (401) se enkrat ponovno prijavi.
export class ShiftFlowClient {
  readonly #credentials: Credentials;
  readonly #fetch: typeof fetch;
  #token: string | undefined;

  constructor(credentials: Credentials, fetchFn: typeof fetch = fetch) {
    this.#credentials = {
      ...credentials,
      baseUrl: credentials.baseUrl.replace(/\/+$/, "")
    };
    this.#fetch = fetchFn;
  }

  async request(method: string, path: string, body?: unknown): Promise<unknown> {
    const hadToken = this.#token !== undefined;
    this.#token ??= await this.#login();

    let response = await this.#send(method, path, body);

    if (response.status === 401 && hadToken) {
      this.#token = await this.#login();
      response = await this.#send(method, path, body);
    }

    return readJson(response);
  }

  #send(method: string, path: string, body?: unknown): Promise<Response> {
    return this.#fetch(`${this.#credentials.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.#token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" })
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  }

  async #login(): Promise<string> {
    const { baseUrl, email, password } = this.#credentials;

    const response = await this.#fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    try {
      const result = (await readJson(response)) as { token: string };
      return result.token;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ApiError(response.status, `Prijava agenta ni uspela: ${message}`);
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  const data: unknown = await response.json().catch(() => null);

  if (response.ok) {
    return data;
  }

  const body = (data ?? {}) as { message?: unknown; errors?: unknown };
  const message =
    typeof body.message === "string"
      ? body.message
      : `Zahteva ni uspela (HTTP ${response.status}).`;
  const details =
    body.errors === undefined ? "" : ` Podrobnosti: ${JSON.stringify(body.errors)}`;

  throw new ApiError(response.status, `${message}${details}`);
}
