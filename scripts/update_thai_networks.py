#!/usr/bin/env python3
"""Refresh the IP networks of Thailand from the public statistics of APNIC.

    python3 scripts/update_thai_networks.py

The site uses them to greet visitors from Thailand in Thai. Once or twice a year is enough.
"""

import json
from collections.abc import Iterable, Iterator
from ipaddress import collapse_addresses, ip_address, ip_network, summarize_address_range
from pathlib import Path
from urllib.request import urlopen

SOURCE = "https://ftp.apnic.net/stats/apnic/delegated-apnic-extended-latest"
TARGET = Path(__file__).parents[1] / "apps/web/src/features/locale/thai-networks.json"


def thai_networks(lines: Iterable[str]) -> Iterator:
    for line in lines:
        # registry|country|type|start|value|date|status|...
        fields = line.split("|")
        if len(fields) < 7 or fields[1] != "TH" or fields[6] not in {"allocated", "assigned"}:
            continue
        start, value = fields[3], int(fields[4])
        if fields[2] == "ipv4":  # the value counts addresses
            first = ip_address(start)
            yield from summarize_address_range(first, first + value - 1)
        elif fields[2] == "ipv6":  # the value is a prefix length
            yield ip_network(f"{start}/{value}")


def main() -> None:
    with urlopen(SOURCE, timeout=120) as response:
        networks = list(thai_networks(response.read().decode().splitlines()))
    collapsed = {
        f"ipv{version}": [str(net) for net in collapse_addresses(n for n in networks if n.version == version)]
        for version in (4, 6)
    }
    TARGET.write_text(json.dumps(collapsed, indent=2) + "\n")
    print({family: len(found) for family, found in collapsed.items()})


if __name__ == "__main__":
    main()
