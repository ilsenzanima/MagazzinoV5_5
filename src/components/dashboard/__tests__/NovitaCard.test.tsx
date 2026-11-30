import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NovitaCard } from "../NovitaCard";

const updateEq = jest.fn().mockResolvedValue({ error: null });
const update = jest.fn(() => ({ eq: updateEq }));
let lastSeen: string | null = null;
let selectError: { message: string } | null = null;

jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: jest.fn(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: selectError ? null : { last_seen_version: lastSeen }, error: selectError }),
        }),
      }),
      update,
    })),
  },
}));
jest.mock("@/components/auth-provider", () => ({
  useAuth: () => ({ user: { id: "u1" }, realRole: "user" }),
}));
jest.mock("@/lib/changelog", () => {
  const actual = jest.requireActual("@/lib/changelog");
  return { ...actual, APP_VERSION: "5.6.0" };
});

beforeEach(() => { jest.clearAllMocks(); lastSeen = null; selectError = null; });

describe("NovitaCard", () => {
  it("mostra le novita' a chi non ha mai chiuso la scheda", async () => {
    render(<NovitaCard />);
    expect(await screen.findByText("Novità")).toBeInTheDocument();
    expect(screen.getByText(/Segnalazioni, Novità e pagina Versione/)).toBeInTheDocument();
  });

  it("non si vede se l'utente ha gia' chiuso la versione attuale", async () => {
    lastSeen = "5.6.0";
    const { container } = render(<NovitaCard />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("riappare se la versione chiusa e' piu' vecchia", async () => {
    lastSeen = "5.5.1";
    render(<NovitaCard />);
    expect(await screen.findByText("Novità")).toBeInTheDocument();
  });

  it("alla chiusura salva la versione nel profilo e sparisce", async () => {
    render(<NovitaCard />);
    fireEvent.click(await screen.findByLabelText("Chiudi le novità"));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ last_seen_version: "5.6.0" }));
    expect(updateEq).toHaveBeenCalledWith("id", "u1");
    expect(screen.queryByText("Novità")).not.toBeInTheDocument();
  });

  it("resta nascosta se non riesce a leggere il profilo o se e' nascosta dal genitore", async () => {
    selectError = { message: "errore" };
    const { container, rerender } = render(<NovitaCard />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    selectError = null;
    rerender(<NovitaCard hidden />);
    expect(container).toBeEmptyDOMElement();
  });
});
