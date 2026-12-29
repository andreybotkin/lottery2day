import { BlockList, isIP } from "node:net";
import networks from "./thai-networks.json";

export type Origin = "thailand" | "elsewhere" | "unknown";

const thailand = new BlockList();
const internal = new BlockList();

const add = (list: BlockList, cidr: string, family: "ipv4" | "ipv6") => {
  const [address = "", prefix] = cidr.split("/");
  list.addSubnet(address, Number(prefix), family);
};
networks.ipv4.forEach((cidr) => add(thailand, cidr, "ipv4"));
networks.ipv6.forEach((cidr) => add(thailand, cidr, "ipv6"));
["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "127.0.0.0/8"].forEach((cidr) =>
  add(internal, cidr, "ipv4"),
);
["::1/128", "fc00::/7", "fe80::/10"].forEach((cidr) => add(internal, cidr, "ipv6"));

/**
 * Where a visitor comes from, decided on this server without asking any outside service.
 *
 * Only the last address of `X-Forwarded-For` counts: our own ingress adds it, while everything
 * before it can be made up by the client. An internal address means that the network in front of
 * the ingress hides the real one.
 */
export function originOf(forwardedFor: string | null): Origin {
  const address =
    forwardedFor
      ?.split(",")
      .at(-1)
      ?.trim()
      .replace(/^::ffff:/i, "") ?? "";
  const version = isIP(address);
  if (version === 0) return "unknown";
  const family = version === 4 ? "ipv4" : "ipv6";
  if (internal.check(address, family)) return "unknown";
  return thailand.check(address, family) ? "thailand" : "elsewhere";
}
