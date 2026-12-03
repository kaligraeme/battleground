/**
 * OT / ICS devices.
 *
 * Ludus has no industrial templates, so an OT device here is an ordinary
 * machine (a Debian or Windows template) plus an Ansible role that turns it
 * into a PLC, HMI, historian and so on. That keeps every range config valid
 * Ludus YAML: on a real Ludus server the same config deploys once roles with
 * these names are installed (`ludus ansible role add …`). Battleground ships
 * the roles as simulated, pre-installed roles, so they validate and "run"
 * during a simulated deploy.
 */

export interface OtRole {
  name: string;
  /** What a real implementation of the role would install. */
  description: string;
  /** Upstream open-source project the role is modelled on. */
  basedOn: string;
  /** Very short device tag for the range map, e.g. "PLC". */
  tag: string;
  /** Ports the device exposes, in the same "NAME PORT" style as template services. */
  services: string[];
}

export const OT_ROLES: readonly OtRole[] = [
  {
    name: 'ot_openplc',
    tag: 'PLC',
    description: 'OpenPLC Runtime: a soft PLC running IEC 61131-3 programs',
    basedOn: 'OpenPLC Runtime',
    services: ['Modbus/TCP 502', 'OpenPLC web 8080 (openplc:openplc)'],
  },
  {
    name: 'ot_conpot_s7',
    tag: 'S7 PLC',
    description: 'Conpot with its default template: a Siemens S7-200 style PLC',
    basedOn: 'Conpot',
    services: ['S7comm 102', 'Modbus/TCP 502', 'HTTP 80', 'SNMP 161/udp'],
  },
  {
    name: 'ot_dnp3_outstation',
    tag: 'RTU',
    description: 'A DNP3 outstation (RTU) built on OpenDNP3',
    basedOn: 'OpenDNP3',
    services: ['DNP3 20000'],
  },
  {
    name: 'ot_bacnet_device',
    tag: 'BACNET',
    description: 'A BACnet/IP building controller (Conpot BACnet profile)',
    basedOn: 'Conpot',
    services: ['BACnet/IP 47808/udp'],
  },
  {
    name: 'ot_process_sim',
    tag: 'PROCESS',
    description: 'A simulated physical process (a chemical plant in the style of GRFICSv2) whose sensors and valves are Modbus I/O',
    basedOn: 'GRFICSv2',
    services: ['Modbus/TCP 502 (I/O)', 'Process view HTTP 80'],
  },
  {
    name: 'ot_fuxa_hmi',
    tag: 'HMI',
    description: 'FUXA web HMI with screens for the plant',
    basedOn: 'FUXA',
    services: ['HMI web 1881'],
  },
  {
    name: 'ot_scadalts',
    tag: 'SCADA',
    description: 'Scada-LTS SCADA server polling the PLCs',
    basedOn: 'Scada-LTS',
    services: ['Scada-LTS web 8080 (admin:admin)'],
  },
  {
    name: 'ot_opcua_server',
    tag: 'OPC UA',
    description: 'An OPC UA server (open62541) exposing PLC tags to supervisory systems',
    basedOn: 'open62541',
    services: ['OPC UA 4840'],
  },
  {
    name: 'ot_historian',
    tag: 'HISTORIAN',
    description: 'A process historian: InfluxDB with Grafana dashboards',
    basedOn: 'InfluxDB + Grafana',
    services: ['InfluxDB 8086', 'Grafana 3000 (admin:admin)'],
  },
  {
    name: 'ot_engineering_tools',
    tag: 'EWS',
    description: 'Engineering workstation tools: OpenPLC Editor, Modbus and OPC UA clients, Wireshark',
    basedOn: 'OpenPLC Editor',
    services: [],
  },
  {
    name: 'ot_zeek_icsnpp',
    tag: 'OT IDS',
    description: 'Passive OT network monitoring: Zeek with the CISA ICSNPP protocol parsers',
    basedOn: 'Zeek + CISA ICSNPP',
    services: ['Zeek logs (SSH 22)'],
  },
];

const ROLE_BY_NAME = new Map(OT_ROLES.map((role) => [role.name, role]));

export function otRole(name: string): OtRole | undefined {
  return ROLE_BY_NAME.get(name);
}

/** Purdue model levels, top (enterprise) to bottom (process). */
export const PURDUE_LEVELS = ['L4 Enterprise', 'L3.5 IT/OT DMZ', 'L3 Operations', 'L2 Supervisory', 'L1 Control', 'L0 Process'] as const;
export type PurdueLevel = (typeof PURDUE_LEVELS)[number];

/** A ready-to-drop OT machine: a template, a size and the roles that give it its job. */
export interface DevicePreset {
  id: string;
  label: string;
  /** Hostname stem for new machines, e.g. `plc` gives `{{ range_id }}-plc`. */
  stem: string;
  template: string;
  os: 'linux' | 'windows';
  purdue: PurdueLevel;
  cpus: number;
  ramGb: number;
  roles: string[];
  description: string;
}

const DEBIAN = 'debian-12-x64-server-template';
const WIN11 = 'win11-22h2-x64-enterprise-template';

export const DEVICE_PRESETS: readonly DevicePreset[] = [
  { id: 'plc', label: 'PLC (OpenPLC)', stem: 'plc', template: DEBIAN, os: 'linux', purdue: 'L1 Control', cpus: 2, ramGb: 2, roles: ['ot_openplc'], description: 'Soft PLC speaking Modbus/TCP' },
  { id: 's7-plc', label: 'Siemens-style PLC (Conpot)', stem: 's7plc', template: DEBIAN, os: 'linux', purdue: 'L1 Control', cpus: 2, ramGb: 2, roles: ['ot_conpot_s7'], description: 'S7comm and Modbus PLC emulation' },
  { id: 'rtu', label: 'RTU (DNP3 outstation)', stem: 'rtu', template: DEBIAN, os: 'linux', purdue: 'L1 Control', cpus: 2, ramGb: 2, roles: ['ot_dnp3_outstation'], description: 'Utility-style remote terminal unit' },
  { id: 'bacnet', label: 'Building controller (BACnet)', stem: 'bacnet', template: DEBIAN, os: 'linux', purdue: 'L1 Control', cpus: 2, ramGb: 2, roles: ['ot_bacnet_device'], description: 'BACnet/IP building automation device' },
  { id: 'process', label: 'Physical process simulator', stem: 'plant', template: DEBIAN, os: 'linux', purdue: 'L0 Process', cpus: 2, ramGb: 2, roles: ['ot_process_sim'], description: 'Simulated plant with Modbus I/O' },
  { id: 'hmi', label: 'HMI (FUXA)', stem: 'hmi', template: DEBIAN, os: 'linux', purdue: 'L2 Supervisory', cpus: 2, ramGb: 2, roles: ['ot_fuxa_hmi'], description: 'Operator screens for the process' },
  { id: 'opcua', label: 'OPC UA server', stem: 'opcua', template: DEBIAN, os: 'linux', purdue: 'L2 Supervisory', cpus: 2, ramGb: 2, roles: ['ot_opcua_server'], description: 'Publishes PLC tags over OPC UA' },
  { id: 'scada', label: 'SCADA server (Scada-LTS)', stem: 'scada', template: DEBIAN, os: 'linux', purdue: 'L3 Operations', cpus: 2, ramGb: 4, roles: ['ot_scadalts'], description: 'Site-wide supervisory control' },
  { id: 'historian', label: 'Historian', stem: 'historian', template: DEBIAN, os: 'linux', purdue: 'L3 Operations', cpus: 2, ramGb: 4, roles: ['ot_historian'], description: 'Process data store with dashboards' },
  { id: 'ews', label: 'Engineering workstation', stem: 'EWS', template: WIN11, os: 'windows', purdue: 'L3 Operations', cpus: 4, ramGb: 8, roles: ['ot_engineering_tools'], description: 'Programs the PLCs' },
  { id: 'ot-monitor', label: 'OT network monitor (Zeek)', stem: 'otmon', template: DEBIAN, os: 'linux', purdue: 'L3 Operations', cpus: 4, ramGb: 4, roles: ['ot_zeek_icsnpp'], description: 'Passive ICS protocol monitoring' },
  { id: 'jump', label: 'DMZ jump host', stem: 'jump', template: DEBIAN, os: 'linux', purdue: 'L3.5 IT/OT DMZ', cpus: 2, ramGb: 2, roles: [], description: 'The only way from IT into OT' },
];

/** The device tag of the first OT role a machine has, if any. */
export function otTag(roles: readonly string[]): string | undefined {
  for (const name of roles) {
    const role = otRole(name);
    if (role) return role.tag;
  }
  return undefined;
}

/** Services an OT role adds to a machine, for the machine's details panel. */
export function otServices(roles: readonly string[]): string[] {
  return roles.flatMap((name) => otRole(name)?.services ?? []);
}
