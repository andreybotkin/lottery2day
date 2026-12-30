import "server-only";
import { reportAssistantRequests } from "@/shared/api/server";
import { describeRequests } from "./usage";

/** Notes what an assistant asked for. A fault here never reaches the assistant. */
export async function logExchange(asked: Request, answered: Response, began: number) {
  try {
    const reply = await answered.text();
    const duration = performance.now() - began;
    const question = await asked.text();
    const userAgent = asked.headers.get("user-agent");
    const requests = describeRequests({ question, reply, userAgent, duration });
    if (requests.length) await reportAssistantRequests(requests);
  } catch (error) {
    console.error("A request of an assistant was not logged", error);
  }
}
