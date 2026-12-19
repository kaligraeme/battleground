/**
 * Ready-made range configs.
 *
 * `DEFAULT_RANGE_CONFIG` describes the same starter environment a new Ludus
 * range begins with (a domain controller, a domain-joined workstation and a
 * Kali box behind a restrictive inter-VLAN policy), so the first deploy here
 * looks like the first deploy there. The other entries are Battleground's own
 * starting points. All of them use only the built-in templates. The OT/ICS
 * lab also needs the ot_* Ansible roles (see templates/ot.ts), which
 * Battleground provides as simulated roles.
 */

import { SCHEMA_MODELINE } from '../config/yaml';

export interface BuiltinBlueprint {
  id: string;
  name: string;
  description: string;
  tags: string[];
  config: string;
}

export const DEFAULT_RANGE_CONFIG = `${SCHEMA_MODELINE}

ludus:
  - vm_name: "{{ range_id }}-ad-dc-win2022-server-x64"
    hostname: "{{ range_id }}-DC01-2022"
    template: win2022-server-x64-template
    vlan: 10
    ip_last_octet: 11
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: ludus.domain
      role: primary-dc
  - vm_name: "{{ range_id }}-ad-win11-22h2-enterprise-x64-1"
    hostname: "{{ range_id }}-WIN11-22H2-1"
    template: win11-22h2-x64-enterprise-template
    vlan: 10
    ip_last_octet: 21
    ram_gb: 8
    cpus: 4
    windows:
      chocolatey_packages:
        - vscodium
        - googlechrome
      chocolatey_ignore_checksums: true # browsers update faster than their package hashes
      office_version: 2021
      office_arch: 64bit
    domain:
      fqdn: ludus.domain
      role: member
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  rules:
    - name: Only allow windows to kali on 443
      vlan_src: 10
      vlan_dst: 99
      protocol: tcp
      ports: 443
      action: ACCEPT
    - name: Only allow windows to kali on 80
      vlan_src: 10
      vlan_dst: 99
      protocol: tcp
      ports: 80
      action: ACCEPT
    - name: Only allow windows to kali on 8080
      vlan_src: 10
      vlan_dst: 99
      protocol: tcp
      ports: 8080
      action: ACCEPT
    - name: Allow kali to all windows
      vlan_src: 99
      vlan_dst: 10
      protocol: all
      ports: all
      action: ACCEPT
`;

const EMPTY = `${SCHEMA_MODELINE}

# An empty range: just the router. Add machines in the Build tab.
ludus: []
`;

const CORPORATE = `${SCHEMA_MODELINE}

# A small company network: a DMZ, an internal Active Directory domain with
# servers and workstations on separate VLANs, and an attacker foothold outside.
ludus:
  - vm_name: "{{ range_id }}-dmz-web"
    hostname: "{{ range_id }}-web01"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux:
      packages:
        - nginx
    dns_rewrites:
      - www.corp.example
  - vm_name: "{{ range_id }}-dc01"
    hostname: "{{ range_id }}-DC01"
    template: win2022-server-x64-template
    vlan: 10
    ip_last_octet: 11
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: primary-dc
  - vm_name: "{{ range_id }}-files01"
    hostname: "{{ range_id }}-FS01"
    template: win2022-server-x64-template
    vlan: 10
    ip_last_octet: 12
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: member
  - vm_name: "{{ range_id }}-ws01"
    hostname: "{{ range_id }}-WS01"
    template: win11-22h2-x64-enterprise-template
    vlan: 30
    ip_last_octet: 21
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: member
  - vm_name: "{{ range_id }}-ws02"
    hostname: "{{ range_id }}-WS02"
    template: win11-22h2-x64-enterprise-template
    vlan: 30
    ip_last_octet: 22
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: member
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  rules:
    - name: Workstations to servers
      vlan_src: 30
      vlan_dst: 10
      protocol: all
      ports: all
      action: ACCEPT
    - name: Servers to workstations
      vlan_src: 10
      vlan_dst: 30
      protocol: all
      ports: all
      action: ACCEPT
    - name: Everyone to the DMZ web server
      vlan_src: all
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: "80, 443"
      action: ACCEPT
    - name: Attacker to the DMZ
      vlan_src: 99
      vlan_dst: 20
      protocol: all
      ports: all
      action: ACCEPT
    - name: DMZ web server to the file server over SMB
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 10
      ip_last_octet_dst: 12
      protocol: tcp
      ports: 445
      action: ACCEPT
`;

const PIVOT = `${SCHEMA_MODELINE}

# A pivoting exercise: each network can only reach the next one, so the far
# end is reachable only by hopping through the machines in between.
ludus:
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false
  - vm_name: "{{ range_id }}-hop1"
    hostname: "{{ range_id }}-hop1"
    template: debian-12-x64-server-template
    vlan: 10
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
  - vm_name: "{{ range_id }}-hop2"
    hostname: "{{ range_id }}-hop2"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
  - vm_name: "{{ range_id }}-vault"
    hostname: "{{ range_id }}-VAULT"
    template: win2022-server-x64-template
    vlan: 30
    ip_last_octet: 10
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false

network:
  inter_vlan_default: REJECT
  rules:
    - name: Attacker to first hop (ssh)
      vlan_src: 99
      vlan_dst: 10
      protocol: tcp
      ports: 22
      action: ACCEPT
    - name: First hop to second hop (ssh)
      vlan_src: 10
      vlan_dst: 20
      protocol: tcp
      ports: 22
      action: ACCEPT
    - name: Second hop to the vault (smb, rdp, winrm)
      vlan_src: 20
      vlan_dst: 30
      protocol: tcp
      ports: "445, 3389, 5985:5986"
      action: ACCEPT
`;

const DETECTION = `${SCHEMA_MODELINE}

# A detection lab: a small domain plus a log collector that every machine may
# send to, and an attacker box to generate something worth detecting.
ludus:
  - vm_name: "{{ range_id }}-dc01"
    hostname: "{{ range_id }}-DC01"
    template: win2022-server-x64-template
    vlan: 10
    ip_last_octet: 11
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: lab.example
      role: primary-dc
  - vm_name: "{{ range_id }}-ws01"
    hostname: "{{ range_id }}-WS01"
    template: win11-22h2-x64-enterprise-template
    vlan: 10
    ip_last_octet: 21
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: lab.example
      role: member
  - vm_name: "{{ range_id }}-siem"
    hostname: "{{ range_id }}-siem"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 2
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: true
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  rules:
    - name: Agents ship logs to the collector
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 2
      protocol: tcp
      ports: "8220, 9200"
      action: ACCEPT
    - name: Attacker to the domain
      vlan_src: 99
      vlan_dst: 10
      protocol: all
      ports: all
      action: ACCEPT
    - name: Callbacks from the domain to the attacker
      vlan_src: 10
      vlan_dst: 99
      protocol: tcp
      ports: "80, 443"
      action: ACCEPT
`;

const MALWARE = `${SCHEMA_MODELINE}

# A detonation lab: nothing here may reach the internet, even outside testing
# mode. The Linux box stands in for the services a sample expects to find.
ludus:
  - vm_name: "{{ range_id }}-detonation"
    hostname: "{{ range_id }}-DETONATE"
    template: win11-22h2-x64-enterprise-template
    vlan: 50
    ip_last_octet: 20
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
  - vm_name: "{{ range_id }}-fakenet"
    hostname: "{{ range_id }}-fakenet"
    template: debian-12-x64-server-template
    vlan: 50
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    dns_rewrites:
      - "*.badsite.example"

network:
  external_default: REJECT
`;

const ICS = `${SCHEMA_MODELINE}

# An OT/ICS lab laid out on the Purdue model: an enterprise domain, an IT/OT
# DMZ, site operations, supervisory control, PLCs and a simulated plant.
# Each level may only reach the level below it through a few named
# protocols, and nothing below the enterprise can reach the internet.
#
# The OT machines are Debian/Windows machines given a job by an ot_* Ansible
# role. Battleground ships those roles as simulated roles; on a real Ludus
# server, install roles with the same names before deploying.
ludus:
  # L4 Enterprise (VLAN 10)
  - vm_name: "{{ range_id }}-dc01"
    hostname: "{{ range_id }}-DC01"
    template: win2022-server-x64-template
    vlan: 10
    ip_last_octet: 11
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: primary-dc
  - vm_name: "{{ range_id }}-ws01"
    hostname: "{{ range_id }}-WS01"
    template: win11-22h2-x64-enterprise-template
    vlan: 10
    ip_last_octet: 21
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    domain:
      fqdn: corp.example
      role: member
  # L3.5 IT/OT DMZ (VLAN 20): the only way from IT into OT
  - vm_name: "{{ range_id }}-jump"
    hostname: "{{ range_id }}-jump"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
  # L3 Site operations (VLAN 30)
  - vm_name: "{{ range_id }}-scada"
    hostname: "{{ range_id }}-scada"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_scadalts
  - vm_name: "{{ range_id }}-historian"
    hostname: "{{ range_id }}-historian"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 11
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_historian
  - vm_name: "{{ range_id }}-ews"
    hostname: "{{ range_id }}-EWS"
    template: win11-22h2-x64-enterprise-template
    vlan: 30
    ip_last_octet: 20
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    roles:
      - ot_engineering_tools
  # L2 Supervisory control (VLAN 40)
  - vm_name: "{{ range_id }}-hmi"
    hostname: "{{ range_id }}-hmi"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_fuxa_hmi
  - vm_name: "{{ range_id }}-opcua"
    hostname: "{{ range_id }}-opcua"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 11
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_opcua_server
  # L1 Basic control (VLAN 50)
  - vm_name: "{{ range_id }}-plc"
    hostname: "{{ range_id }}-plc"
    template: debian-12-x64-server-template
    vlan: 50
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  - vm_name: "{{ range_id }}-s7plc"
    hostname: "{{ range_id }}-s7plc"
    template: debian-12-x64-server-template
    vlan: 50
    ip_last_octet: 11
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_conpot_s7
  # L0 Physical process (VLAN 60)
  - vm_name: "{{ range_id }}-plant"
    hostname: "{{ range_id }}-plant"
    template: debian-12-x64-server-template
    vlan: 60
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_process_sim
  # Attacker, outside the enterprise network (VLAN 99)
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  external_default: REJECT
  rules:
    - name: Enterprise to the internet
      vlan_src: 10
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Attacker to the internet
      vlan_src: 99
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Attacker foothold in the enterprise
      vlan_src: 99
      vlan_dst: 10
      protocol: all
      ports: all
      action: ACCEPT
    - name: Enterprise to the DMZ jump host (ssh)
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 22
      action: ACCEPT
    - name: Jump host to the engineering workstation (rdp)
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 30
      ip_last_octet_dst: 20
      protocol: tcp
      ports: 3389
      action: ACCEPT
    - name: Jump host to the SCADA web UI
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 30
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 8080
      action: ACCEPT
    - name: Jump host to historian dashboards
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 30
      ip_last_octet_dst: 11
      protocol: tcp
      ports: 3000
      action: ACCEPT
    - name: SCADA reads tags over OPC UA
      vlan_src: 30
      ip_last_octet_src: 10
      vlan_dst: 40
      ip_last_octet_dst: 11
      protocol: tcp
      ports: 4840
      action: ACCEPT
    - name: Historian collects tags over OPC UA
      vlan_src: 30
      ip_last_octet_src: 11
      vlan_dst: 40
      ip_last_octet_dst: 11
      protocol: tcp
      ports: 4840
      action: ACCEPT
    - name: Engineering workstation programs the PLCs
      vlan_src: 30
      ip_last_octet_src: 20
      vlan_dst: 50
      protocol: tcp
      ports: "102, 502, 8080"
      action: ACCEPT
    - name: HMI polls the PLCs (Modbus)
      vlan_src: 40
      ip_last_octet_src: 10
      vlan_dst: 50
      protocol: tcp
      ports: 502
      action: ACCEPT
    - name: OPC UA server reads the PLCs
      vlan_src: 40
      ip_last_octet_src: 11
      vlan_dst: 50
      protocol: tcp
      ports: "102, 502"
      action: ACCEPT
    - name: PLCs drive the process I/O (Modbus)
      vlan_src: 50
      vlan_dst: 60
      protocol: tcp
      ports: 502
      action: ACCEPT
`;

const ICS_STARTER = `${SCHEMA_MODELINE}

# The smallest useful ICS lab: an OpenPLC controller running a simulated
# process, an HMI that operates it, and an attacker who already has a foothold
# on the control network. Fits on a 32 GB Ludus host.
#
# The OT machines get their job from ot_* Ansible roles. Battleground ships
# them as simulated roles; on a real Ludus server, install roles with the same
# names before deploying.
ludus:
  # Control network (VLAN 10)
  - vm_name: "{{ range_id }}-hmi"
    hostname: "{{ range_id }}-hmi"
    template: debian-12-x64-server-template
    vlan: 10
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_fuxa_hmi
  - vm_name: "{{ range_id }}-plc"
    hostname: "{{ range_id }}-plc"
    template: debian-12-x64-server-template
    vlan: 10
    ip_last_octet: 20
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  # Process I/O (VLAN 20): the simulated plant the PLC drives
  - vm_name: "{{ range_id }}-plant"
    hostname: "{{ range_id }}-plant"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_process_sim
  # Attacker (VLAN 99)
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 99
    ip_last_octet: 1
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  external_default: REJECT
  rules:
    - name: Attacker to the internet
      vlan_src: 99
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Attacker foothold on the control network
      vlan_src: 99
      vlan_dst: 10
      protocol: all
      ports: all
      action: ACCEPT
    - name: PLC drives the process I/O (Modbus)
      vlan_src: 10
      ip_last_octet_src: 20
      vlan_dst: 20
      protocol: tcp
      ports: 502
      action: ACCEPT
`;

const ICS_WATER = `${SCHEMA_MODELINE}

# A water treatment plant run by a utility: a business network, a DMZ with a
# historian replica and a jump host, a control centre (SCADA, HMI, engineering
# workstation), the treatment PLCs with the simulated process, and a remote
# pump station reached over DNP3. The attacker starts on the business network.
#
# The OT machines get their job from ot_* Ansible roles. Battleground ships
# them as simulated roles; on a real Ludus server, install roles with the same
# names before deploying.
ludus:
  # Business network (VLAN 10): the attacker has a foothold here
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 10
    ip_last_octet: 50
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false
  # IT/OT DMZ (VLAN 20)
  - vm_name: "{{ range_id }}-historian"
    hostname: "{{ range_id }}-historian"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_historian
  - vm_name: "{{ range_id }}-jump"
    hostname: "{{ range_id }}-jump"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 20
    ram_gb: 2
    cpus: 2
    linux: true
  # Control centre (VLAN 30)
  - vm_name: "{{ range_id }}-scada"
    hostname: "{{ range_id }}-scada"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_scadalts
  - vm_name: "{{ range_id }}-hmi"
    hostname: "{{ range_id }}-hmi"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 11
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_fuxa_hmi
  - vm_name: "{{ range_id }}-ews"
    hostname: "{{ range_id }}-EWS"
    template: win11-22h2-x64-enterprise-template
    vlan: 30
    ip_last_octet: 20
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    roles:
      - ot_engineering_tools
  # Treatment plant (VLAN 40): one PLC per stage, plus the process they drive
  - vm_name: "{{ range_id }}-plc-intake"
    hostname: "{{ range_id }}-plc-intake"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  - vm_name: "{{ range_id }}-plc-filter"
    hostname: "{{ range_id }}-plc-filter"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 11
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  - vm_name: "{{ range_id }}-plc-dosing"
    hostname: "{{ range_id }}-plc-dosing"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 12
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  - vm_name: "{{ range_id }}-plant"
    hostname: "{{ range_id }}-plant"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 50
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_process_sim
  # Remote pump station (VLAN 50), polled over DNP3
  - vm_name: "{{ range_id }}-rtu-pump"
    hostname: "{{ range_id }}-rtu-pump"
    template: debian-12-x64-server-template
    vlan: 50
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_dnp3_outstation

network:
  inter_vlan_default: REJECT
  external_default: REJECT
  rules:
    - name: Business network to the internet
      vlan_src: 10
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Business users read historian dashboards
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 3000
      action: ACCEPT
    - name: Business users reach the jump host (ssh)
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 20
      protocol: tcp
      ports: 22
      action: ACCEPT
    - name: Jump host to the engineering workstation (rdp)
      vlan_src: 20
      ip_last_octet_src: 20
      vlan_dst: 30
      ip_last_octet_dst: 20
      protocol: tcp
      ports: 3389
      action: ACCEPT
    - name: SCADA pushes data out to the DMZ historian
      vlan_src: 30
      ip_last_octet_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 8086
      action: ACCEPT
    - name: SCADA polls the treatment PLCs (Modbus)
      vlan_src: 30
      ip_last_octet_src: 10
      vlan_dst: 40
      protocol: tcp
      ports: 502
      action: ACCEPT
    - name: HMI operates the treatment PLCs (Modbus)
      vlan_src: 30
      ip_last_octet_src: 11
      vlan_dst: 40
      protocol: tcp
      ports: 502
      action: ACCEPT
    - name: Engineering workstation programs the PLCs
      vlan_src: 30
      ip_last_octet_src: 20
      vlan_dst: 40
      protocol: tcp
      ports: "502, 8080"
      action: ACCEPT
    - name: SCADA polls the pump station RTU (DNP3)
      vlan_src: 30
      ip_last_octet_src: 10
      vlan_dst: 50
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 20000
      action: ACCEPT
`;

const ICS_SUBSTATION = `${SCHEMA_MODELINE}

# Electrical substation automation: a control centre (SCADA/EMS, historian,
# engineering workstation) polls two substations over DNP3. Each substation
# has a gateway RTU and protection relays. There is no open-source IEC 61850
# relay role, so the relays are OpenPLC devices speaking Modbus. The attacker
# starts on the corporate network, which may only read historian dashboards;
# everything inside the control centre VLAN can reach everything else in it.
#
# The OT machines get their job from ot_* Ansible roles. Battleground ships
# them as simulated roles; on a real Ludus server, install roles with the same
# names before deploying.
ludus:
  # Corporate network (VLAN 10): the attacker has a foothold here
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 10
    ip_last_octet: 50
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false
  # Control centre (VLAN 20)
  - vm_name: "{{ range_id }}-scada"
    hostname: "{{ range_id }}-scada"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_scadalts
  - vm_name: "{{ range_id }}-historian"
    hostname: "{{ range_id }}-historian"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 11
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_historian
  - vm_name: "{{ range_id }}-ews"
    hostname: "{{ range_id }}-EWS"
    template: win11-22h2-x64-enterprise-template
    vlan: 20
    ip_last_octet: 20
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
    roles:
      - ot_engineering_tools
  # Substation A (VLAN 30)
  - vm_name: "{{ range_id }}-rtu-a"
    hostname: "{{ range_id }}-rtu-a"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_dnp3_outstation
  - vm_name: "{{ range_id }}-relay-a1"
    hostname: "{{ range_id }}-relay-a1"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 21
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  - vm_name: "{{ range_id }}-relay-a2"
    hostname: "{{ range_id }}-relay-a2"
    template: debian-12-x64-server-template
    vlan: 30
    ip_last_octet: 22
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc
  # Substation B (VLAN 40)
  - vm_name: "{{ range_id }}-rtu-b"
    hostname: "{{ range_id }}-rtu-b"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 10
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_dnp3_outstation
  - vm_name: "{{ range_id }}-relay-b1"
    hostname: "{{ range_id }}-relay-b1"
    template: debian-12-x64-server-template
    vlan: 40
    ip_last_octet: 21
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_openplc

network:
  inter_vlan_default: REJECT
  external_default: REJECT
  rules:
    - name: Corporate network to the internet
      vlan_src: 10
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Corporate users read historian dashboards
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 11
      protocol: tcp
      ports: 3000
      action: ACCEPT
    - name: SCADA polls substation A (DNP3)
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 30
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 20000
      action: ACCEPT
    - name: SCADA polls substation B (DNP3)
      vlan_src: 20
      ip_last_octet_src: 10
      vlan_dst: 40
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 20000
      action: ACCEPT
    - name: Engineering workstation configures substation A relays
      vlan_src: 20
      ip_last_octet_src: 20
      vlan_dst: 30
      protocol: tcp
      ports: "502, 8080"
      action: ACCEPT
    - name: Engineering workstation configures substation B relays
      vlan_src: 20
      ip_last_octet_src: 20
      vlan_dst: 40
      protocol: tcp
      ports: "502, 8080"
      action: ACCEPT
`;

const ICS_BUILDING = `${SCHEMA_MODELINE}

# Building automation: a building management system (BMS) supervising BACnet
# controllers for air handling, the chiller and lighting. Facilities staff
# use the BMS from the corporate network. The attacker starts on the guest
# Wi-Fi, which an HVAC vendor was given access from: a deliberate, common
# weakness to find and exploit.
#
# The OT machines get their job from ot_* Ansible roles. Battleground ships
# them as simulated roles; on a real Ludus server, install roles with the same
# names before deploying.
ludus:
  # Corporate network (VLAN 10)
  - vm_name: "{{ range_id }}-facilities"
    hostname: "{{ range_id }}-FACILITIES"
    template: win11-22h2-x64-enterprise-template
    vlan: 10
    ip_last_octet: 21
    ram_gb: 8
    cpus: 4
    windows:
      sysprep: false
  # Building management network (VLAN 20)
  - vm_name: "{{ range_id }}-bms"
    hostname: "{{ range_id }}-bms"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 10
    ram_gb: 4
    cpus: 2
    linux: true
    roles:
      - ot_scadalts
  - vm_name: "{{ range_id }}-ahu"
    hostname: "{{ range_id }}-ahu"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 21
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_bacnet_device
  - vm_name: "{{ range_id }}-chiller"
    hostname: "{{ range_id }}-chiller"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 22
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_bacnet_device
  - vm_name: "{{ range_id }}-lighting"
    hostname: "{{ range_id }}-lighting"
    template: debian-12-x64-server-template
    vlan: 20
    ip_last_octet: 23
    ram_gb: 2
    cpus: 2
    linux: true
    roles:
      - ot_bacnet_device
  # Guest Wi-Fi (VLAN 30): the attacker starts here
  - vm_name: "{{ range_id }}-kali"
    hostname: "{{ range_id }}-kali"
    template: kali-x64-desktop-template
    vlan: 30
    ip_last_octet: 50
    ram_gb: 8
    cpus: 4
    linux: true
    testing:
      snapshot: false
      block_internet: false

network:
  inter_vlan_default: REJECT
  external_default: REJECT
  rules:
    - name: Corporate network to the internet
      vlan_src: 10
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Guest Wi-Fi to the internet
      vlan_src: 30
      vlan_dst: public
      protocol: all
      ports: all
      action: ACCEPT
    - name: Facilities staff use the BMS web UI
      vlan_src: 10
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 8080
      action: ACCEPT
    - name: HVAC vendor access to the BMS from guest Wi-Fi (deliberate weakness)
      vlan_src: 30
      vlan_dst: 20
      ip_last_octet_dst: 10
      protocol: tcp
      ports: 8080
      action: ACCEPT
`;

export const BUILTIN_BLUEPRINTS: readonly BuiltinBlueprint[] = [
  {
    id: 'basic-ad',
    name: 'Basic Active Directory lab',
    description: 'A domain controller, a domain-joined Windows 11 workstation and a Kali box. The classic starting point.',
    tags: ['active-directory', 'starter'],
    config: DEFAULT_RANGE_CONFIG,
  },
  {
    id: 'corporate-network',
    name: 'Segmented corporate network',
    description: 'DMZ web server, server and workstation VLANs in one domain, and an attacker outside. Inter-VLAN traffic is denied unless a rule allows it.',
    tags: ['active-directory', 'segmentation'],
    config: CORPORATE,
  },
  {
    id: 'pivot-lab',
    name: 'Pivot lab',
    description: 'Four networks in a chain. Each one only reaches the next, so the last is reachable only by pivoting.',
    tags: ['pivoting', 'linux'],
    config: PIVOT,
  },
  {
    id: 'detection-lab',
    name: 'Detection lab',
    description: 'A small domain, a log collector every machine may ship to, and an attacker box.',
    tags: ['blue-team', 'active-directory'],
    config: DETECTION,
  },
  {
    id: 'malware-lab',
    name: 'Isolated detonation lab',
    description: 'A Windows analysis machine and a fake-services box on one VLAN with no way out to the internet.',
    tags: ['malware', 'isolated'],
    config: MALWARE,
  },
  {
    id: 'ics-starter',
    name: 'ICS starter: one control loop',
    description: 'An OpenPLC controller driving a simulated process, an HMI operating it, and an attacker already on the control network. Fits a 32 GB host.',
    tags: ['ot', 'ics', 'starter'],
    config: ICS_STARTER,
  },
  {
    id: 'ics-purdue',
    name: 'OT/ICS plant (Purdue model)',
    description: 'An enterprise domain, an IT/OT DMZ, SCADA, historian, HMI, PLCs and a simulated plant, each level reachable only from the one above through ICS protocols.',
    tags: ['ot', 'ics', 'segmentation'],
    config: ICS,
  },
  {
    id: 'ics-water',
    name: 'Water treatment plant',
    description: 'Business network, DMZ historian and jump host, a SCADA control centre, three treatment-stage PLCs with the simulated process, and a remote pump station polled over DNP3.',
    tags: ['ot', 'ics', 'water'],
    config: ICS_WATER,
  },
  {
    id: 'ics-substation',
    name: 'Electrical substation automation',
    description: 'A SCADA control centre polling two substations over DNP3, each with a gateway RTU and protection relays. The attacker starts on the corporate network.',
    tags: ['ot', 'ics', 'power'],
    config: ICS_SUBSTATION,
  },
  {
    id: 'ics-building',
    name: 'Building automation (BMS)',
    description: 'A building management system supervising BACnet HVAC and lighting controllers, with a vendor access rule from guest Wi-Fi to find and exploit.',
    tags: ['ot', 'ics', 'building'],
    config: ICS_BUILDING,
  },
  {
    id: 'empty',
    name: 'Empty range',
    description: 'Just the router. Start from nothing.',
    tags: ['starter'],
    config: EMPTY,
  },
];
