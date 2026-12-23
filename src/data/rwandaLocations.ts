import type { BusinessSettings } from '../types/index.ts';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface RwandaCell {
  name: string;
  villages: string[];
}

export interface RwandaSector {
  name: string;
  center: Coordinates;
  cells: RwandaCell[];
}

export interface RwandaDistrict {
  name: string;
  province: 'Kigali City' | 'Eastern Province' | 'Northern Province' | 'Southern Province' | 'Western Province';
  zoneType: 'kigali' | 'upcountry';
  center: Coordinates;
  sectors: RwandaSector[];
}

export const ATLAS_STORE_ORIGIN = {
  lat: -1.9441,
  lng: 30.0619,
  name: 'Atlas Store Ltd · Cartier Mateus, Nyarugenge',
  address: 'Kigali - Nyarugenge / Cartier Mateus, Honest Alcade Legacy Mateus Building, F1 Room 04'
};

export const RWANDA_DISTRICTS: RwandaDistrict[] = [
  // ==========================================
  // KIGALI CITY (ALL 3 DISTRICTS, ALL SECTORS)
  // ==========================================
  {
    name: 'Nyarugenge',
    province: 'Kigali City',
    zoneType: 'kigali',
    center: { lat: -1.9441, lng: 30.0619 },
    sectors: [
      {
        name: 'Nyarugenge',
        center: { lat: -1.9465, lng: 30.0604 },
        cells: [
          { name: 'Kiyovu', villages: ['Amizero', 'Cercle Sportif', 'Imena', 'Indatwa', 'Ishema', 'Rugunga', 'Ubumwe'] },
          { name: 'Biryogo', villages: ['Biryogo', 'Gabiro', 'Isoko', 'Nyiranuma', 'Umurimo'] },
          { name: 'Agatare', villages: ['Agatare', 'Amahoro', 'Inkurunziza', 'Kigali', 'Ubumanzi'] },
          { name: 'Rwampara', villages: ['Amahoro', 'Gasharu', 'Intwari', 'Nyabugogo', 'Rwampara'] }
        ]
      },
      {
        name: 'Muhima',
        center: { lat: -1.9395, lng: 30.0631 },
        cells: [
          { name: 'Amahoro', villages: ['Amahoro', 'Amizero', 'Ikaze', 'Inkingi', 'Ubuzima'] },
          { name: 'Kabasengerezi', villages: ['Icyeza', 'Intwari', 'Kabasengerezi', 'Rugarama'] },
          { name: 'Nyabugogo', villages: ['Abeza', 'Gakindo', 'Kiruhura', 'Nyabugogo', 'Ubucuruzi'] },
          { name: 'Rugenge', villages: ['Amajyambere', 'Imanzi', 'Rugenge', 'Urugwiro'] },
          { name: 'Tetero', villages: ['Indamutsa', 'Indangamirwa', 'Tetero', 'Ubumwe'] },
          { name: 'Ubumwe', villages: ['Bwahirimba', 'Duterimbere', 'Nyakabingo', 'Ubumwe'] }
        ]
      },
      {
        name: 'Gitega',
        center: { lat: -1.9532, lng: 30.0568 },
        cells: [
          { name: 'Akabahizi', villages: ['Gihanga', 'Iterambere', 'Izuba', 'Nyaburanga', 'Urumuri'] },
          { name: 'Akaziba', villages: ['Akaziba', 'Amahoro', 'Kigali', 'Ubumanzi'] },
          { name: 'Gacyamo', villages: ['Amahoro', 'Gacyamo', 'Intwari', 'Urukundo'] },
          { name: 'Kigarama', villages: ['Amahoro', 'Kigarama', 'Ruhurura', 'Ubumwe'] },
          { name: 'Kinyange', villages: ['Amizero', 'Kinyange', 'Nyarurembo', 'Ubwiyunge'] }
        ]
      },
      {
        name: 'Kimisagara',
        center: { lat: -1.9562, lng: 30.0445 },
        cells: [
          { name: 'Kamuhoza', villages: ['Buhoro', 'Busasampfu', 'Isangano', 'Karama', 'Ntaraga'] },
          { name: 'Katabaro', villages: ['Amahoro', 'Katabaro', 'Kigali', 'Umurinzi'] },
          { name: 'Kimisagara', villages: ['Akabeza', 'Amahoro', 'Gasharu', 'Kigina', 'Sano'] }
        ]
      },
      {
        name: 'Nyamirambo',
        center: { lat: -1.9765, lng: 30.0458 },
        cells: [
          { name: 'Cyivugiza', villages: ['Amahoro', 'Cyivugiza', 'Karisimbi', 'Munanira', 'Sheli'] },
          { name: 'Gasharu', villages: ['Gasharu', 'Kagunga', 'Kiberinka', 'Rukatsa'] },
          { name: 'Mumena', villages: ['Akabeza', 'Irembo', 'Kiberinka', 'Mumena', 'Rwezamenyo'] },
          { name: 'Rugarama', villages: ['Kiberinka', 'Munanira', 'Rugarama', 'Rusisiro'] }
        ]
      },
      {
        name: 'Rwezamenyo',
        center: { lat: -1.9648, lng: 30.0492 },
        cells: [
          { name: 'Kabuguru I', villages: ['Amahoro', 'Kabuguru', 'Muhabura', 'Ubumwe'] },
          { name: 'Kabuguru II', villages: ['Indatwa', 'Intwari', 'Kabuguru', 'Urukundo'] },
          { name: 'Rwezamenyo I', villages: ['Abatarushwa', 'Indatwa', 'Intwari', 'Rwezamenyo'] },
          { name: 'Rwezamenyo II', villages: ['Amahoro', 'Rwezamenyo', 'Ubumwe', 'Ubwiyunge'] }
        ]
      },
      {
        name: 'Nyakabanda',
        center: { lat: -1.9688, lng: 30.0412 },
        cells: [
          { name: 'Munanira I', villages: ['Kabeza', 'Munanira', 'Nyagasozi', 'Rwezamenyo'] },
          { name: 'Munanira II', villages: ['Kamwiza', 'Kanyange', 'Munanira', 'Nyakabanda'] },
          { name: 'Nyakabanda I', villages: ['Akinkware', 'Gapfupfu', 'Kokobe', 'Nyakabanda'] },
          { name: 'Nyakabanda II', villages: ['Kabeza', 'Karuruma', 'Nyakabanda', 'Rugarama'] }
        ]
      },
      {
        name: 'Kigali',
        center: { lat: -1.9685, lng: 30.0172 },
        cells: [
          { name: 'Kigali', villages: ['Akagera', 'Kigali', 'Nyabikenke', 'Rubungo'] },
          { name: 'Mwendo', villages: ['Akamatamu', 'Bikombe', 'Kanyiranganji', 'Mwendo'] },
          { name: 'Nyabugogo', villages: ['Gitikinyoni', 'Kanyinya', 'Nyabugogo', 'Ruhondo'] },
          { name: 'Ruriba', villages: ['Kigese', 'Nyabikokora', 'Ruhango', 'Ruriba'] },
          { name: 'Rwesero', villages: ['Akabugingo', 'Kinyana', 'Rwesero', 'Vuganyana'] }
        ]
      },
      {
        name: 'Kanyinya',
        center: { lat: -1.9082, lng: 30.0085 },
        cells: [
          { name: 'Nyamweru', villages: ['Bwana', 'Mubuga', 'Nyamweru', 'Ruhengeri'] },
          { name: 'Nzove', villages: ['Bibungo', 'Kagasa', 'Nzove', 'Rutonde'] },
          { name: 'Taba', villages: ['Kagugu', 'Nyarurama', 'Ruhinga', 'Taba'] }
        ]
      },
      {
        name: 'Mageragere',
        center: { lat: -2.0124, lng: 30.0258 },
        cells: [
          { name: 'Kankuba', villages: ['Kamugina', 'Kankuba', 'Musave', 'Nyarubuye'] },
          { name: 'Kavumu', villages: ['Ayabaramba', 'Kavumu', 'Kibisogi', 'Nyarurenzi'] },
          { name: 'Mataba', villages: ['Burema', 'Gahombo', 'Mataba', 'Nyakabingo'] },
          { name: 'Ntungamo', villages: ['Gatovu', 'Nyabikenke', 'Ntungamo', 'Rubungo'] },
          { name: 'Runzenze', villages: ['Gisunzu', 'Kigali', 'Runzenze', 'Uwurugenge'] }
        ]
      }
    ]
  },
  {
    name: 'Gasabo',
    province: 'Kigali City',
    zoneType: 'kigali',
    center: { lat: -1.9186, lng: 30.1066 },
    sectors: [
      {
        name: 'Kimironko',
        center: { lat: -1.9462, lng: 30.1255 },
        cells: [
          { name: 'Bibare', villages: ['Abatuje', 'Amariza', 'Imanzi', 'Inganji', 'Nyagatovu'] },
          { name: 'Kibagabaga', villages: ['Akintwari', 'Buranga', 'Gasharu', 'Kageyo', 'Karisimbi', 'Ramiro'] },
          { name: 'Nyagatovu', villages: ['Iriba', 'Isangano', 'Itetero', 'Ubukorikori', 'Urugwiro'] }
        ]
      },
      {
        name: 'Remera',
        center: { lat: -1.9544, lng: 30.1112 },
        cells: [
          { name: 'Nyabisindu', villages: ['Amarembo I', 'Amarembo II', 'Gihanga', 'Kigugu', 'Rugarama'] },
          { name: 'Nyarutarama', villages: ['Gishushu', 'Juru', 'Kamahwa', 'Kangondo I', 'Kangondo II', 'Kibaza'] },
          { name: 'Rukiri I', villages: ['Agashyitsi', 'Amajyambere', 'Gisimenti', 'Izuba', 'Urumuri'] },
          { name: 'Rukiri II', villages: ['Amahoro', 'Rebero', 'Rugando', 'Ruturusu I', 'Ruturusu II'] }
        ]
      },
      {
        name: 'Kacyiru',
        center: { lat: -1.9408, lng: 30.0868 },
        cells: [
          { name: 'Kamatamu', villages: ['Amajyambere', 'Bwahirimba', 'Cyimana', 'Kamatamu', 'Nyenyeri'] },
          { name: 'Kamutwa', villages: ['Agasaro', 'Gasharu', 'Inkingi', 'Kanserege', 'Urugwiro'] },
          { name: 'Kibaza', villages: ['Amahoro', 'Ineza', 'Kibaza', 'Virunga'] }
        ]
      },
      {
        name: 'Kimihurura',
        center: { lat: -1.9538, lng: 30.0915 },
        cells: [
          { name: 'Kamukina', villages: ['Inyange', 'Isangano', 'Kamukina', 'Urugero'] },
          { name: 'Kimihurura', villages: ['Amahoro', 'Imihigo', 'Intwari', 'Kimihurura', 'Rwezamenyo'] },
          { name: 'Rugando', villages: ['Gasasa', 'Marembo', 'Rugando', 'Taba'] }
        ]
      },
      {
        name: 'Kinyinya',
        center: { lat: -1.9062, lng: 30.1118 },
        cells: [
          { name: 'Gacuriro', villages: ['Agatare', 'Akanyamugabo', 'Cyesha', 'Gacuriro', 'Urumuri'] },
          { name: 'Gasharu', villages: ['Agasharu', 'Kami', 'Kigobe', 'Nyarugunga'] },
          { name: 'Kagugu', villages: ['Giheka', 'Kabasengerezi', 'Kagugu', 'Nyakabanda'] },
          { name: 'Murama', villages: ['Binunga', 'Murama', 'Ngaruyinka', 'Rusenyi'] }
        ]
      },
      {
        name: 'Gisozi',
        center: { lat: -1.9228, lng: 30.0685 },
        cells: [
          { name: 'Musezero', villages: ['Amahoro', 'Gasave', 'Kagara', 'Musezero', 'Ntora'] },
          { name: 'Ruhango', villages: ['Kanyinya', 'Kumukenke', 'Ruhango', 'Umurava'] }
        ]
      },
      {
        name: 'Gatsata',
        center: { lat: -1.9185, lng: 30.0492 },
        cells: [
          { name: 'Karuruma', villages: ['Akabahizi', 'Bigabiro', 'Karuruma', 'Murehe', 'Taba'] },
          { name: 'Nyamabuye', villages: ['Gasharu', 'Hanika', 'Nyamabuye', 'Rubonobono'] },
          { name: 'Nyamugari', villages: ['Agatare', 'Amahoro', 'Kigali', 'Nyamugari'] }
        ]
      },
      {
        name: 'Ndera',
        center: { lat: -1.9365, lng: 30.1842 },
        cells: [
          { name: 'Bwiza', villages: ['Akarwaza', 'Bwiza', 'Gasharu', 'Mukuyu'] },
          { name: 'Cyaruzinge', villages: ['Cyaruzinge', 'Gasharu', 'Karama', 'Kibenga'] },
          { name: 'Kibenga', villages: ['Buhaza', 'Gisura', 'Kibenga', 'Runyonza'] },
          { name: 'Masoro', villages: ['Byimana', 'Kigabiro', 'Masoro', 'Mubuga'] },
          { name: 'Rudashya', villages: ['Kabeza', 'Kigali', 'Munini', 'Rudashya'] }
        ]
      },
      {
        name: 'Rusororo',
        center: { lat: -1.9702, lng: 30.1945 },
        cells: [
          { name: 'Bisenga', villages: ['Bisenga', 'Gasagara', 'Kigabiro', 'Ruhanga'] },
          { name: 'Kabuga I', villages: ['Amahoro', 'Kabeza', 'Kabuga', 'Kigarama'] },
          { name: 'Kabuga II', villages: ['Gahanga', 'Kabuga', 'Kibenga', 'Nyakagezi'] },
          { name: 'Kinyana', villages: ['Busanza', 'Kigabiro', 'Kinyana', 'Nyagahinga'] },
          { name: 'Ruhanga', villages: ['Kabeza', 'Mirama', 'Nyagasozi', 'Ruhanga'] }
        ]
      },
      {
        name: 'Bumbogo',
        center: { lat: -1.8942, lng: 30.1455 },
        cells: [
          { name: 'Kinyaga', villages: ['Akakaza', 'Kinyaga', 'Musave', 'Zindiro'] },
          { name: 'Mvuzo', villages: ['Gikombe', 'Kigabiro', 'Mvuzo', 'Nyarubuye'] },
          { name: 'Ngara', villages: ['Birembo', 'Gahinga', 'Ngara', 'Ruhanya'] },
          { name: 'Nkuzuzu', villages: ['Akamasaro', 'Kigali', 'Nkuzuzu', 'Rubingo'] }
        ]
      },
      {
        name: 'Jabana',
        center: { lat: -1.8745, lng: 30.0685 },
        cells: [
          { name: 'Akamatamu', villages: ['Akamatamu', 'Kabuye', 'Murehe', 'Nyacyonga'] },
          { name: 'Bweramvura', villages: ['Bweramvura', 'Gihogwe', 'Kagasa', 'Nyakabingo'] },
          { name: 'Kabuye', villages: ['Amahoro', 'Gasharu', 'Kabuye', 'Karuruma'] },
          { name: 'Kidashya', villages: ['Agatare', 'Kidashya', 'Mubuga', 'Rwanyanza'] }
        ]
      },
      {
        name: 'Jali',
        center: { lat: -1.8685, lng: 30.0255 },
        cells: [
          { name: 'Agateko', villages: ['Agateko', 'Bugaragara', 'Kigarama', 'Nyabikenke'] },
          { name: 'Buhiza', villages: ['Buhiza', 'Gasharu', 'Kanyoni', 'Rwankuba'] },
          { name: 'Muko', villages: ['Gasharu', 'Kivugiza', 'Muko', 'Nyakabingo'] },
          { name: 'Nkusi', villages: ['Agatare', 'Nkusi', 'Rugarama', 'Taba'] }
        ]
      },
      {
        name: 'Nduba',
        center: { lat: -1.8698, lng: 30.1045 },
        cells: [
          { name: 'Butare', villages: ['Butare', 'Gasanze', 'Kagarama', 'Rukeri'] },
          { name: 'Gasanze', villages: ['Burema', 'Gasanze', 'Kigabiro', 'Nyarubuye'] },
          { name: 'Gatunga', villages: ['Gatunga', 'Kigali', 'Nyabikenke', 'Shango'] },
          { name: 'Sha', villages: ['Gahinga', 'Kigarama', 'Muremure', 'Sha'] }
        ]
      },
      {
        name: 'Gikomero',
        center: { lat: -1.8842, lng: 30.2285 },
        cells: [
          { name: 'Gasagara', villages: ['Gasagara', 'Kibobo', 'Murambi', 'Nyarubuye'] },
          { name: 'Gicaca', villages: ['Gicaca', 'Kagugu', 'Munini', 'Rubona'] },
          { name: 'Munini', villages: ['Gasharu', 'Munini', 'Nyakabingo', 'Rwankuba'] }
        ]
      },
      {
        name: 'Rutunga',
        center: { lat: -1.8425, lng: 30.1755 },
        cells: [
          { name: 'Gasabo', villages: ['Gasabo', 'Kagasa', 'Nyabikenke', 'Rubungo'] },
          { name: 'Indatemwa', villages: ['Indatemwa', 'Kigabiro', 'Munini', 'Taba'] },
          { name: 'Kabaliza', villages: ['Gasharu', 'Kabaliza', 'Kacyiru', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Kicukiro',
    province: 'Kigali City',
    zoneType: 'kigali',
    center: { lat: -1.9815, lng: 30.1042 },
    sectors: [
      {
        name: 'Kicukiro',
        center: { lat: -1.9695, lng: 30.1008 },
        cells: [
          { name: 'Gasharu', villages: ['Amajyambere', 'Gasharu', 'Sakirwa', 'Urumuri'] },
          { name: 'Kagina', villages: ['Gasharu', 'Iriba', 'Kagina', 'Umuco'] },
          { name: 'Kicukiro', villages: ['Isoko', 'Kicukiro', 'Nyarurembo', 'Ubumwe'] },
          { name: 'Ngoma', villages: ['Ahitegeye', 'Ngoma', 'Urugwiro'] }
        ]
      },
      {
        name: 'Niboye',
        center: { lat: -1.9735, lng: 30.1145 },
        cells: [
          { name: 'Gatare', villages: ['Byimana', 'Gatare', 'Imena', 'Kigarama', 'Rurembo'] },
          { name: 'Niboye', villages: ['Duterimbere', 'Gakina', 'Niboye', 'Sovu'] },
          { name: 'Nyakabanda', villages: ['Amahoro', 'Bwahirimba', 'Nyakabanda', 'Ubwiyunge'] }
        ]
      },
      {
        name: 'Kanombe',
        center: { lat: -1.9722, lng: 30.1558 },
        cells: [
          { name: 'Busanza', villages: ['Amahoro', 'Busanza', 'Gasharu', 'Kabeza', 'Nyarugunga'] },
          { name: 'Kabeza', villages: ['Akabeza', 'Giporoso', 'Juru', 'Kabeza', 'Karama'] },
          { name: 'Karama', villages: ['Byimana', 'Karama', 'Nyarurembo', 'Urukundo'] },
          { name: 'Rubirizi', villages: ['Amajyambere', 'Buhaza', 'Itunda', 'Rubirizi'] }
        ]
      },
      {
        name: 'Nyarugunga',
        center: { lat: -1.9788, lng: 30.1782 },
        cells: [
          { name: 'Kamashashi', villages: ['Indatwa', 'Kabagendwa', 'Kamashashi', 'Mukoni'] },
          { name: 'Nonko', villages: ['Gahoromani', 'Kavumu', 'Nonko', 'Runyonza'] },
          { name: 'Rwimbogo', villages: ['Kabeza', 'Kinyana', 'Nyagahinga', 'Rwimbogo'] }
        ]
      },
      {
        name: 'Gikondo',
        center: { lat: -1.9668, lng: 30.0755 },
        cells: [
          { name: 'Kagunga', villages: ['Gatare', 'Kagunga', 'Kanserege', 'Rebero'] },
          { name: 'Kanserege', villages: ['Kanserege I', 'Kanserege II', 'Kanserege III', 'Marembo'] },
          { name: 'Kinunga', villages: ['Kinunga', 'Nyarurembo', 'Ruganwa', 'Ubumwe'] }
        ]
      },
      {
        name: 'Kigarama',
        center: { lat: -1.9885, lng: 30.0792 },
        cells: [
          { name: 'Bwerankori', villages: ['Bwerankori', 'Gasharu', 'Itaba', 'Nyenyeri'] },
          { name: 'Karugira', villages: ['Iriba', 'Karugira', 'Murama', 'Taba'] },
          { name: 'Kigarama', villages: ['Kigarama', 'Nyakabingo', 'Rebero', 'Urumuri'] },
          { name: 'Nyarurama', villages: ['Gahanga', 'Kamabuye', 'Nyarurama', 'Zivu'] },
          { name: 'Rwampara', villages: ['Amahoro', 'Nyarurembo', 'Rwampara', 'Ubumwe'] }
        ]
      },
      {
        name: 'Gatenga',
        center: { lat: -1.9838, lng: 30.0898 },
        cells: [
          { name: 'Gatenga', villages: ['Amahoro', 'Gatenga', 'Isangano', 'Nyarurembo'] },
          { name: 'Karambo', villages: ['Gasharu', 'Karambo', 'Nyanza', 'Rugarama'] },
          { name: 'Nyanza', villages: ['Cyeru', 'Gahanga', 'Nyanza', 'Rebero'] },
          { name: 'Nyarurama', villages: ['Bigo', 'Nyarurama', 'Ruhanga', 'Taba'] }
        ]
      },
      {
        name: 'Kagarama',
        center: { lat: -1.9862, lng: 30.1065 },
        cells: [
          { name: 'Kanserege', villages: ['Byimana', 'Kanserege', 'Kigali', 'Umucyo'] },
          { name: 'Muyange', villages: ['Agatare', 'Muyange', 'Nyakabingo', 'Rugando'] },
          { name: 'Rukatsa', villages: ['Kabeza', 'Nyarurama', 'Rukatsa', 'Taba'] }
        ]
      },
      {
        name: 'Gahanga',
        center: { lat: -2.0255, lng: 30.1125 },
        cells: [
          { name: 'Gahanga', villages: ['Gahanga', 'Kagasa', 'Nyamabuye', 'Rugarama'] },
          { name: 'Kagasa', villages: ['Kagasa', 'Karembure', 'Nyakabingo', 'Rwabutenge'] },
          { name: 'Karembure', villages: ['Bigo', 'Kamabuye', 'Karembure', 'Murinja'] },
          { name: 'Murinja', villages: ['Gasharu', 'Kibenga', 'Murinja', 'Nyarubuye'] },
          { name: 'Nunga', villages: ['Kabeza', 'Nunga', 'Rubirizi', 'Rwamaya'] },
          { name: 'Rwabutenge', villages: ['Gahanga', 'Kigabiro', 'Rwabutenge', 'Taba'] }
        ]
      },
      {
        name: 'Masaka',
        center: { lat: -2.0085, lng: 30.2055 },
        cells: [
          { name: 'Ayabaramba', villages: ['Ayabaramba', 'Kabuga', 'Nyamabuye', 'Ruhanga'] },
          { name: 'Cyimo', villages: ['Cyimo', 'Gako', 'Kibenga', 'Murambi'] },
          { name: 'Gako', villages: ['Buhaza', 'Gako', 'Kigabiro', 'Nyarubuye'] },
          { name: 'Mbabe', villages: ['Kabeza', 'Mbabe', 'Murama', 'Ruhanga'] },
          { name: 'Rusheshe', villages: ['Gasharu', 'Kabeza', 'Rusheshe', 'Taba'] }
        ]
      }
    ]
  },

  // ==========================================
  // EASTERN PROVINCE (7 DISTRICTS)
  // ==========================================
  {
    name: 'Rwamagana',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -1.9486, lng: 30.4347 },
    sectors: [
      {
        name: 'Kigabiro',
        center: { lat: -1.9498, lng: 30.4368 },
        cells: [
          { name: 'Cyanya', villages: ['Birimbo', 'Cyanya', 'Kigabiro', 'Nyagasenyi'] },
          { name: 'Nyarugenge', villages: ['Gishari', 'Nyarugenge', 'Rwamagana Centre', 'Sovu'] },
          { name: 'Sibagire', villages: ['Buhaza', 'Kagugu', 'Sibagire', 'Taba'] }
        ]
      },
      {
        name: 'Muhazi',
        center: { lat: -1.9225, lng: 30.4055 },
        cells: [
          { name: 'Byimana', villages: ['Byimana', 'Kageyo', 'Nsinda', 'Rukomo'] },
          { name: 'Kabare', villages: ['Gasharu', 'Kabare', 'Karambi', 'Nyarubuye'] },
          { name: 'Kitazigurwa', villages: ['Kitazigurwa', 'Murehe', 'Rugarama'] }
        ]
      },
      {
        name: 'Muyumbu',
        center: { lat: -1.9812, lng: 30.2588 },
        cells: [
          { name: 'Akinyambo', villages: ['Akinyambo', 'Kagasa', 'Nyarubuye', 'Rubona'] },
          { name: 'Bujyujyu', villages: ['Bujyujyu', 'Kigabiro', 'Munini'] },
          { name: 'Nyarukombe', villages: ['Gasharu', 'Nyarukombe', 'Rugarama'] }
        ]
      },
      {
        name: 'Nyakariro',
        center: { lat: -1.9955, lng: 30.3125 },
        cells: [
          { name: 'Bihembe', villages: ['Bihembe', 'Kagugu', 'Munini', 'Taba'] },
          { name: 'Gatare', villages: ['Gatare', 'Kigarama', 'Nyakariro'] }
        ]
      }
    ]
  },
  {
    name: 'Bugesera',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -2.1456, lng: 30.1128 },
    sectors: [
      {
        name: 'Nyamata',
        center: { lat: -2.1495, lng: 30.0942 },
        cells: [
          { name: 'Kanazi', villages: ['Gahanga', 'Kanazi', 'Kigusa', 'Rugarama'] },
          { name: 'Kayumba', villages: ['Gasharu', 'Kayumba', 'Maranyundo', 'Nyarugenge'] },
          { name: 'Nyamata y’Umujyi', villages: ['Gahembe', 'Gaseke', 'Nyamata Centre', 'Rukora'] }
        ]
      },
      {
        name: 'Ntarama',
        center: { lat: -2.0842, lng: 30.0685 },
        cells: [
          { name: 'Cyugaro', villages: ['Cyugaro', 'Kagasa', 'Kayumba', 'Ntarama'] },
          { name: 'Kanzenze', villages: ['Cyingombe', 'Kanzenze', 'Rugarama'] }
        ]
      },
      {
        name: 'Mayange',
        center: { lat: -2.1982, lng: 30.1515 },
        cells: [
          { name: 'Gakamba', villages: ['Gakamba', 'Kibenga', 'Mbyo', 'Nyarubuye'] },
          { name: 'Kibenga', villages: ['Kibenga', 'Kagenge', 'Mayange Centre'] }
        ]
      },
      {
        name: 'Rilima',
        center: { lat: -2.1422, lng: 30.2285 },
        cells: [
          { name: 'Kabeza', villages: ['Kabeza', 'Kimaranzara', 'Nyabagendwa'] },
          { name: 'Ntarama', villages: ['Gasharu', 'Ntarama', 'Rilima Centre'] }
        ]
      }
    ]
  },
  {
    name: 'Kayonza',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -1.9082, lng: 30.5255 },
    sectors: [
      {
        name: 'Mukarange',
        center: { lat: -1.9025, lng: 30.5185 },
        cells: [
          { name: 'Bwiza', villages: ['Bwiza', 'Kayonza Centre', 'Mburabuturo', 'Rugendabari'] },
          { name: 'Kayonza', villages: ['Gasharu', 'Kayonza', 'Nyamirambo', 'Rukara'] },
          { name: 'Nyagatovu', villages: ['Kabeza', 'Nyagatovu', 'Taba'] }
        ]
      },
      {
        name: 'Kabarondo',
        center: { lat: -2.0125, lng: 30.5742 },
        cells: [
          { name: 'Cyabajwa', villages: ['Cyabajwa', 'Kabarondo Centre', 'Rusera'] },
          { name: 'Cyinzovu', villages: ['Cyinzovu', 'Gasharu', 'Nyarubuye'] }
        ]
      },
      {
        name: 'Rukara',
        center: { lat: -1.8165, lng: 30.5068 },
        cells: [
          { name: 'Karubamba', villages: ['Karubamba', 'Kigabiro', 'Rukara'] },
          { name: 'Rukara', villages: ['Gahini', 'Rukara', 'Rwimbogo'] }
        ]
      }
    ]
  },
  {
    name: 'Nyagatare',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -1.2965, lng: 30.3268 },
    sectors: [
      {
        name: 'Nyagatare',
        center: { lat: -1.2982, lng: 30.3252 },
        cells: [
          { name: 'Barija', villages: ['Barija A', 'Barija B', 'Mirama', 'Nyagatare Centre'] },
          { name: 'Nyagatare', villages: ['Gakirage', 'Nyarutarama', 'Ryabega', 'Rwempasha'] },
          { name: 'Rutaraka', villages: ['Gasharu', 'Kamagiri', 'Rutaraka'] }
        ]
      },
      {
        name: 'Karangazi',
        center: { lat: -1.4255, lng: 30.4152 },
        cells: [
          { name: 'Kamazi', villages: ['Kamazi', 'Ndama', 'Rwimiyaga'] },
          { name: 'Nyagashanga', villages: ['Kabeza', 'Nyagashanga', 'Rugarama'] }
        ]
      },
      {
        name: 'Mimuri',
        center: { lat: -1.3685, lng: 30.2682 },
        cells: [
          { name: 'Gakoma', villages: ['Gakoma', 'Mimuri', 'Rugarama'] },
          { name: 'Rugari', villages: ['Kigasha', 'Rugari', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Gatsibo',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -1.5945, lng: 30.4225 },
    sectors: [
      {
        name: 'Kabarore',
        center: { lat: -1.5522, lng: 30.4352 },
        cells: [
          { name: 'Kabarore', villages: ['Kabarore Centre', 'Kigabiro', 'Marimba', 'Simbwa'] },
          { name: 'Karenge', villages: ['Gasharu', 'Karenge', 'Nyabikiri'] }
        ]
      },
      {
        name: 'Kiramuruzi',
        center: { lat: -1.6822, lng: 30.4158 },
        cells: [
          { name: 'Akabuga', villages: ['Akabuga', 'Kiramuruzi Centre', 'Nyabugogo'] },
          { name: 'Gakenke', villages: ['Gakenke', 'Nyarubuye', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Ngoma',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -2.1562, lng: 30.5385 },
    sectors: [
      {
        name: 'Kibungo',
        center: { lat: -2.1598, lng: 30.5422 },
        cells: [
          { name: 'Cyasemakamba', villages: ['Cyasemakamba', 'Kibungo Centre', 'Karenge'] },
          { name: 'Gahima', villages: ['Gahima', 'Kigabiro', 'Rugarama'] },
          { name: 'Kigabiro', villages: ['Kigabiro', 'Nyaruvumu', 'Taba'] }
        ]
      },
      {
        name: 'Sake',
        center: { lat: -2.2385, lng: 30.3982 },
        cells: [
          { name: 'Gafunzo', villages: ['Gafunzo', 'Nyarugenge', 'Sake'] },
          { name: 'Rukoma', villages: ['Kabeza', 'Rukoma', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Kirehe',
    province: 'Eastern Province',
    zoneType: 'upcountry',
    center: { lat: -2.2662, lng: 30.6542 },
    sectors: [
      {
        name: 'Kirehe',
        center: { lat: -2.2665, lng: 30.6548 },
        cells: [
          { name: 'Gahama', villages: ['Gahama', 'Kirehe Centre', 'Nyarutunga'] },
          { name: 'Nyamugari', villages: ['Kabeza', 'Nyamugari', 'Rugarama'] }
        ]
      },
      {
        name: 'Nyamugari',
        center: { lat: -2.2225, lng: 30.6845 },
        cells: [
          { name: 'Bukora', villages: ['Bukora', 'Kigabiro', 'Nyarubuye'] },
          { name: 'Kazizi', villages: ['Gasharu', 'Kazizi', 'Nyakagezi'] }
        ]
      }
    ]
  },

  // ==========================================
  // NORTHERN PROVINCE (5 DISTRICTS)
  // ==========================================
  {
    name: 'Musanze',
    province: 'Northern Province',
    zoneType: 'upcountry',
    center: { lat: -1.4998, lng: 29.6349 },
    sectors: [
      {
        name: 'Muhoza',
        center: { lat: -1.5005, lng: 29.6345 },
        cells: [
          { name: 'Cyabararika', villages: ['Cyabararika', 'Gisesero', 'Kabazungu', 'Nyarubande'] },
          { name: 'Kigombe', villages: ['Kigombe', 'Mugara', 'Musanze Centre', 'Nyarugenge'] },
          { name: 'Mpenge', villages: ['Gasharu', 'Mpenge', 'Nyakabingo', 'Ruhengeri'] },
          { name: 'Ruhengeri', villages: ['Bukane', 'Gakeri', 'Karisimbi', 'Ruhengeri'] }
        ]
      },
      {
        name: 'Kinigi',
        center: { lat: -1.4442, lng: 29.5895 },
        cells: [
          { name: 'Bisoke', villages: ['Bisoke', 'Kagano', 'Nyonirima'] },
          { name: 'Kampanga', villages: ['Kabeza', 'Kampanga', 'Nyarugina'] }
        ]
      },
      {
        name: 'Cyuve',
        center: { lat: -1.4822, lng: 29.6628 },
        cells: [
          { name: 'Bukinanyana', villages: ['Bukinanyana', 'Kabeza', 'Rwebeya'] },
          { name: 'Kabeza', villages: ['Cyuve', 'Kabeza', 'Migeshi'] }
        ]
      },
      {
        name: 'Busogo',
        center: { lat: -1.5522, lng: 29.5558 },
        cells: [
          { name: 'Gisesero', villages: ['Byimana', 'Gisesero', 'Kavumu'] },
          { name: 'Sahara', villages: ['Kabeza', 'Nyabirehe', 'Sahara'] }
        ]
      }
    ]
  },
  {
    name: 'Gicumbi',
    province: 'Northern Province',
    zoneType: 'upcountry',
    center: { lat: -1.5765, lng: 30.0672 },
    sectors: [
      {
        name: 'Byumba',
        center: { lat: -1.5768, lng: 30.0665 },
        cells: [
          { name: 'Gacurabwenge', villages: ['Byumba Centre', 'Gacurabwenge', 'Nyarutarama'] },
          { name: 'Kibali', villages: ['Gasharu', 'Kibali', 'Nyamiyaga'] },
          { name: 'Nyakabungo', villages: ['Kabeza', 'Nyakabungo', 'Rugarama'] }
        ]
      },
      {
        name: 'Kageyo',
        center: { lat: -1.6122, lng: 30.0422 },
        cells: [
          { name: 'Gihembe', villages: ['Gihembe', 'Kageyo', 'Muhondo'] },
          { name: 'Kabuga', villages: ['Kabuga', 'Nyarubuye', 'Ruvune'] }
        ]
      }
    ]
  },
  {
    name: 'Rulindo',
    province: 'Northern Province',
    zoneType: 'upcountry',
    center: { lat: -1.7235, lng: 29.9985 },
    sectors: [
      {
        name: 'Base',
        center: { lat: -1.6942, lng: 29.9325 },
        cells: [
          { name: 'Cyohoha', villages: ['Base Centre', 'Cyohoha', 'Gitare'] },
          { name: 'Rwamahwa', villages: ['Gasharu', 'Rwamahwa', 'Taba'] }
        ]
      },
      {
        name: 'Bushoki',
        center: { lat: -1.7512, lng: 29.9742 },
        cells: [
          { name: 'Gako', villages: ['Bushoki Centre', 'Gako', 'Nyirangarama'] },
          { name: 'Kayenzi', villages: ['Kabeza', 'Kayenzi', 'Nyarubuye'] }
        ]
      },
      {
        name: 'Shyorongi',
        center: { lat: -1.8425, lng: 29.9912 },
        cells: [
          { name: 'Bugaragara', villages: ['Bugaragara', 'Kanyinya', 'Shyorongi'] },
          { name: 'Kigali', villages: ['Kigali', 'Muvumo', 'Rubona'] }
        ]
      }
    ]
  },
  {
    name: 'Gakenke',
    province: 'Northern Province',
    zoneType: 'upcountry',
    center: { lat: -1.6915, lng: 29.7895 },
    sectors: [
      {
        name: 'Gakenke',
        center: { lat: -1.6918, lng: 29.7892 },
        cells: [
          { name: 'Kagoma', villages: ['Gakenke Centre', 'Kagoma', 'Nganzo'] },
          { name: 'Rusagara', villages: ['Gasharu', 'Nyarubuye', 'Rusagara'] }
        ]
      },
      {
        name: 'Nemba',
        center: { lat: -1.6485, lng: 29.7985 },
        cells: [
          { name: 'Buranga', villages: ['Buranga', 'Kivugiza', 'Nemba'] },
          { name: 'Mucaca', villages: ['Gahinga', 'Mucaca', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Burera',
    province: 'Northern Province',
    zoneType: 'upcountry',
    center: { lat: -1.4842, lng: 29.8325 },
    sectors: [
      {
        name: 'Cyanika',
        center: { lat: -1.3512, lng: 29.7422 },
        cells: [
          { name: 'Gisovu', villages: ['Cyanika Border', 'Gisovu', 'Kamanyana'] },
          { name: 'Kabyiniro', villages: ['Kabyiniro', 'Kagitega', 'Nyarubuye'] }
        ]
      },
      {
        name: 'Butaro',
        center: { lat: -1.4098, lng: 29.8415 },
        cells: [
          { name: 'Gatsibo', villages: ['Butaro Hospital', 'Gatsibo', 'Mubuga'] },
          { name: 'Rusumo', villages: ['Gasharu', 'Nyarubande', 'Rusumo'] }
        ]
      }
    ]
  },

  // ==========================================
  // SOUTHERN PROVINCE (8 DISTRICTS)
  // ==========================================
  {
    name: 'Huye',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.5967, lng: 29.7394 },
    sectors: [
      {
        name: 'Ngoma',
        center: { lat: -2.5968, lng: 29.7398 },
        cells: [
          { name: 'Butare', villages: ['Butare Centre', 'Cyarwa', 'Kabutare', 'Matyazo'] },
          { name: 'Matyazo', villages: ['Gasharu', 'Matyazo', 'Ngoma', 'Rango'] },
          { name: 'Ngoma', villages: ['Kabeza', 'Ngoma', 'Taba'] }
        ]
      },
      {
        name: 'Tumba',
        center: { lat: -2.6205, lng: 29.7445 },
        cells: [
          { name: 'Cyarwa', villages: ['Agatare', 'Cyarwa', 'Mukoni', 'Tumba'] },
          { name: 'Cyimana', villages: ['Cyimana', 'Gitwa', 'Rango'] }
        ]
      },
      {
        name: 'Mbazi',
        center: { lat: -2.5515, lng: 29.7322 },
        cells: [
          { name: 'Gatobotobo', villages: ['Gatobotobo', 'Kabuga', 'Mbazi'] },
          { name: 'Mutunda', villages: ['Gasharu', 'Mutunda', 'Rugango'] }
        ]
      }
    ]
  },
  {
    name: 'Muhanga',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.0785, lng: 29.7565 },
    sectors: [
      {
        name: 'Nyamabuye',
        center: { lat: -2.0788, lng: 29.7562 },
        cells: [
          { name: 'Gahogo', villages: ['Gahogo', 'Gitarama Centre', 'Kavumu', 'Nyarucyamu'] },
          { name: 'Gifumba', villages: ['Gasharu', 'Gifumba', 'Remera'] },
          { name: 'Gitarama', villages: ['Gitarama', 'Kabeza', 'Nyarubuye'] }
        ]
      },
      {
        name: 'Shyogwe',
        center: { lat: -2.1145, lng: 29.7615 },
        cells: [
          { name: 'Kinini', villages: ['Kinini', 'Mubuga', 'Shyogwe'] },
          { name: 'Ruli', villages: ['Gasharu', 'Nyarubuye', 'Ruli'] }
        ]
      },
      {
        name: 'Cyeza',
        center: { lat: -2.0615, lng: 29.8055 },
        cells: [
          { name: 'Biringaga', villages: ['Biringaga', 'Cyeza', 'Nyarugenge'] },
          { name: 'Kigarama', villages: ['Kigarama', 'Makera', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Kamonyi',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.0085, lng: 29.8825 },
    sectors: [
      {
        name: 'Runda',
        center: { lat: -1.9642, lng: 29.9685 },
        cells: [
          { name: 'Gihara', villages: ['Gihara', 'Ruyenzi', 'Taba'] },
          { name: 'Kaginyonga', villages: ['Bishenyi', 'Kaginyonga', 'Runda'] },
          { name: 'Ruyenzi', villages: ['Gasharu', 'Nyagacyamo', 'Ruyenzi'] }
        ]
      },
      {
        name: 'Gacurabwenge',
        center: { lat: -2.0112, lng: 29.8842 },
        cells: [
          { name: 'Gihinga', villages: ['Gihinga', 'Kamonyi Centre', 'Nyarubuye'] },
          { name: 'Kigembe', villages: ['Gasharu', 'Kigembe', 'Taba'] }
        ]
      },
      {
        name: 'Musambira',
        center: { lat: -2.0545, lng: 29.8325 },
        cells: [
          { name: 'Cyambwe', villages: ['Cyambwe', 'Kivumu', 'Musambira'] },
          { name: 'Karengera', villages: ['Kabeza', 'Karengera', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Nyanza',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.3515, lng: 29.7508 },
    sectors: [
      {
        name: 'Busasamana',
        center: { lat: -2.3518, lng: 29.7512 },
        cells: [
          { name: 'Kibinja', villages: ['Kibinja', 'Nyanza Centre', 'Rukari'] },
          { name: 'Nyanza', villages: ['Gahondo', 'Nyanza', 'Rwesero'] }
        ]
      },
      {
        name: 'Mukingo',
        center: { lat: -2.3045, lng: 29.7485 },
        cells: [
          { name: 'Cyerezo', villages: ['Cyerezo', 'Gatagara', 'Mpanga'] },
          { name: 'Nkomero', villages: ['Gasharu', 'Nkomero', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Ruhango',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.2315, lng: 29.7785 },
    sectors: [
      {
        name: 'Ruhango',
        center: { lat: -2.2318, lng: 29.7788 },
        cells: [
          { name: 'Buhoro', villages: ['Buhoro', 'Nyamagana', 'Ruhango Centre'] },
          { name: 'Munini', villages: ['Gasharu', 'Munini', 'Tambwe'] }
        ]
      },
      {
        name: 'Kinazi',
        center: { lat: -2.2155, lng: 29.8825 },
        cells: [
          { name: 'Burima', villages: ['Burima', 'Kinazi Centre', 'Rutabo'] },
          { name: 'Gisali', villages: ['Gisali', 'Nyarubuye', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Nyamagabe',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.4735, lng: 29.5665 },
    sectors: [
      {
        name: 'Gasaka',
        center: { lat: -2.4738, lng: 29.5668 },
        cells: [
          { name: 'Kigeme', villages: ['Gikongoro Centre', 'Kigeme', 'Nyamagabe'] },
          { name: 'Nyabivumu', villages: ['Gasharu', 'Nyabivumu', 'Nzega'] }
        ]
      },
      {
        name: 'Kitabi',
        center: { lat: -2.5325, lng: 29.4125 },
        cells: [
          { name: 'Kagano', villages: ['Kagano', 'Kitabi', 'Uwingugu'] },
          { name: 'Mujuga', villages: ['Gasharu', 'Mujuga', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Nyaruguru',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.6965, lng: 29.5245 },
    sectors: [
      {
        name: 'Kibeho',
        center: { lat: -2.6485, lng: 29.5525 },
        cells: [
          { name: 'Kibeho', villages: ['Kibeho Centre', 'Mpanda', 'Mubuga'] },
          { name: 'Nyange', villages: ['Gasharu', 'Nyange', 'Rugarama'] }
        ]
      },
      {
        name: 'Ngoma',
        center: { lat: -2.7125, lng: 29.5885 },
        cells: [
          { name: 'Fugi', villages: ['Fugi', 'Kibangu', 'Ngoma'] },
          { name: 'Mubuga', villages: ['Gasharu', 'Mubuga', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Gisagara',
    province: 'Southern Province',
    zoneType: 'upcountry',
    center: { lat: -2.6125, lng: 29.8325 },
    sectors: [
      {
        name: 'Ndora',
        center: { lat: -2.6128, lng: 29.8328 },
        cells: [
          { name: 'Cyamukuza', villages: ['Cyamukuza', 'Gisagara Centre', 'Ndora'] },
          { name: 'Gisagara', villages: ['Dahwe', 'Gisagara', 'Mukande'] }
        ]
      },
      {
        name: 'Save',
        center: { lat: -2.5595, lng: 29.7825 },
        cells: [
          { name: 'Gatoki', villages: ['Gatoki', 'Rwanza', 'Save Centre'] },
          { name: 'Munazi', villages: ['Gasharu', 'Munazi', 'Zivu'] }
        ]
      }
    ]
  },

  // ==========================================
  // WESTERN PROVINCE (7 DISTRICTS)
  // ==========================================
  {
    name: 'Rubavu',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -1.7024, lng: 29.2568 },
    sectors: [
      {
        name: 'Gisenyi',
        center: { lat: -1.7028, lng: 29.2562 },
        cells: [
          { name: 'Amahoro', villages: ['Amahoro', 'Gisenyi Centre', 'Umuganda'] },
          { name: 'Bugoyi', villages: ['Bugoyi', 'Kivu', 'Mbugangari'] },
          { name: 'Kivumu', villages: ['Kivumu', 'Nengo', 'Rubavu'] },
          { name: 'Mbugangari', villages: ['Buhuru', 'Gacuba', 'Mbugangari'] }
        ]
      },
      {
        name: 'Rubavu',
        center: { lat: -1.6825, lng: 29.2885 },
        cells: [
          { name: 'Buhaza', villages: ['Buhaza', 'Byahi', 'Rukoko'] },
          { name: 'Murara', villages: ['Gikombe', 'Murara', 'Nyarubande'] }
        ]
      },
      {
        name: 'Nyamyumba',
        center: { lat: -1.7515, lng: 29.2855 },
        cells: [
          { name: 'Burushya', villages: ['Brasserie', 'Burushya', 'Kiraga'] },
          { name: 'Rubona', villages: ['Kivumu', 'Nyamyumba', 'Rubona'] }
        ]
      }
    ]
  },
  {
    name: 'Rusizi',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -2.4845, lng: 28.9075 },
    sectors: [
      {
        name: 'Kamembe',
        center: { lat: -2.4848, lng: 28.9072 },
        cells: [
          { name: 'Cyangugu', villages: ['Cyangugu', 'Kamembe Centre', 'Mont Cyangugu'] },
          { name: 'Gihundwe', villages: ['Gihundwe', 'Kamashangi', 'Ruganda'] },
          { name: 'Kamashangi', villages: ['Gasharu', 'Kamashangi', 'Nyarugenge'] }
        ]
      },
      {
        name: 'Bugarama',
        center: { lat: -2.6925, lng: 29.0125 },
        cells: [
          { name: 'Nyamagana', villages: ['Bugarama Centre', 'Nyamagana', 'Pera'] },
          { name: 'Ryankana', villages: ['Gasharu', 'Ryankana', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Karongi',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -2.0605, lng: 29.3475 },
    sectors: [
      {
        name: 'Bwishyura',
        center: { lat: -2.0608, lng: 29.3472 },
        cells: [
          { name: 'Gitarama', villages: ['Gitarama', 'Kibuye Centre', 'Kiniha'] },
          { name: 'Kibuye', villages: ['Bwishyura', 'Kibuye', 'Nyarusazi'] }
        ]
      },
      {
        name: 'Rubengera',
        center: { lat: -2.0545, lng: 29.4185 },
        cells: [
          { name: 'Gacaca', villages: ['Gacaca', 'Mataba', 'Rubengera Centre'] },
          { name: 'Gitwa', villages: ['Gasharu', 'Gitwa', 'Rugarama'] }
        ]
      }
    ]
  },
  {
    name: 'Nyabihu',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -1.6515, lng: 29.5065 },
    sectors: [
      {
        name: 'Mukamira',
        center: { lat: -1.6155, lng: 29.5085 },
        cells: [
          { name: 'Jaba', villages: ['Jaba', 'Kanyove', 'Mukamira Centre'] },
          { name: 'Rugeshi', villages: ['Gasharu', 'Rugeshi', 'Rurengeri'] }
        ]
      },
      {
        name: 'Bigogwe',
        center: { lat: -1.6385, lng: 29.4225 },
        cells: [
          { name: 'Arusha', villages: ['Arusha', 'Bigogwe', 'Kijote'] },
          { name: 'Kora', villages: ['Gasharu', 'Kora', 'Rega'] }
        ]
      }
    ]
  },
  {
    name: 'Nyamasheke',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -2.3325, lng: 29.1185 },
    sectors: [
      {
        name: 'Kagano',
        center: { lat: -2.3328, lng: 29.1182 },
        cells: [
          { name: 'Gako', villages: ['Gako', 'Kagano Centre', 'Mubumbano'] },
          { name: 'Shara', villages: ['Gasharu', 'Nyarugenge', 'Shara'] }
        ]
      },
      {
        name: 'Kanjongo',
        center: { lat: -2.3045, lng: 29.1645 },
        cells: [
          { name: 'Kibogora', villages: ['Kanjongo', 'Kibogora', 'Susa'] },
          { name: 'Raro', villages: ['Gasharu', 'Raro', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Ngororero',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -1.8685, lng: 29.6225 },
    sectors: [
      {
        name: 'Ngororero',
        center: { lat: -1.8688, lng: 29.6222 },
        cells: [
          { name: 'Kaseke', villages: ['Kaseke', 'Mugano', 'Ngororero Centre'] },
          { name: 'Rususa', villages: ['Gasharu', 'Nyange', 'Rususa'] }
        ]
      },
      {
        name: 'Kabaya',
        center: { lat: -1.7345, lng: 29.5585 },
        cells: [
          { name: 'Gaseke', villages: ['Gaseke', 'Kabaya Centre', 'Ngoma'] },
          { name: 'Mwendo', villages: ['Gasharu', 'Mwendo', 'Taba'] }
        ]
      }
    ]
  },
  {
    name: 'Rutsiro',
    province: 'Western Province',
    zoneType: 'upcountry',
    center: { lat: -1.9385, lng: 29.3285 },
    sectors: [
      {
        name: 'Gihango',
        center: { lat: -1.9388, lng: 29.3282 },
        cells: [
          { name: 'Congo Nil', villages: ['Congo Nil', 'Gihango Centre', 'Mataba'] },
          { name: 'Shyembe', villages: ['Gasharu', 'Murunda', 'Shyembe'] }
        ]
      },
      {
        name: 'Boneza',
        center: { lat: -1.9085, lng: 29.3025 },
        cells: [
          { name: 'Bushaka', villages: ['Boneza', 'Bushaka', 'Kinunu'] },
          { name: 'Nkora', villages: ['Gasharu', 'Nkora', 'Taba'] }
        ]
      }
    ]
  }
];

export function getRwandaDistrict(districtName: string): RwandaDistrict | undefined {
  return RWANDA_DISTRICTS.find((d) => d.name.toLowerCase() === (districtName || '').toLowerCase());
}

export function getSectorsForDistrict(districtName: string): RwandaSector[] {
  return getRwandaDistrict(districtName)?.sectors || [];
}

export function getCellsForSector(districtName: string, sectorName: string): RwandaCell[] {
  const sectors = getSectorsForDistrict(districtName);
  return sectors.find((s) => s.name.toLowerCase() === (sectorName || '').toLowerCase())?.cells || [];
}

export function getVillagesForCell(districtName: string, sectorName: string, cellName: string): string[] {
  const cells = getCellsForSector(districtName, sectorName);
  return cells.find((c) => c.name.toLowerCase() === (cellName || '').toLowerCase())?.villages || [];
}

/**
 * Haversine distance in km multiplied by 1.25 road winding factor
 */
export function calculateHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const roadKm = R * c * 1.25;
  return Math.max(0.2, Math.round(roadKm * 10) / 10);
}

export function parseDeliveryZoneFees(jsonStr?: string): Record<string, number> {
  if (!jsonStr) return {};
  try {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const num = Number(value);
      if (key.trim() && Number.isFinite(num) && num >= 0) {
        clean[key.trim()] = Math.round(num);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export interface DeliveryQuote {
  fee: number;
  baseZoneFee: number;
  distanceKm: number;
  distanceSurcharge: number;
  freeRadiusKm: number;
  perKmRate: number;
  zoneLabel: string;
  isCustomZoneFee: boolean;
  resolvedLat: number;
  resolvedLng: number;
}

export function calculateDeliveryQuote(params: {
  district: string;
  sector?: string;
  lat?: number | null;
  lng?: number | null;
  settings: BusinessSettings;
}): DeliveryQuote {
  const { district, sector, lat, lng, settings } = params;

  if (district === 'pickup') {
    return {
      fee: 0,
      baseZoneFee: 0,
      distanceKm: 0,
      distanceSurcharge: 0,
      freeRadiusKm: 0,
      perKmRate: 0,
      zoneLabel: 'Self-Pickup at Cartier Mateus Showroom',
      isCustomZoneFee: false,
      resolvedLat: ATLAS_STORE_ORIGIN.lat,
      resolvedLng: ATLAS_STORE_ORIGIN.lng
    };
  }

  const distObj = getRwandaDistrict(district);
  const secObj = distObj?.sectors.find((s) => s.name.toLowerCase() === (sector || '').toLowerCase());
  const resolvedLat =
    typeof lat === 'number' && Number.isFinite(lat)
      ? lat
      : secObj?.center.lat ?? distObj?.center.lat ?? ATLAS_STORE_ORIGIN.lat;
  const resolvedLng =
    typeof lng === 'number' && Number.isFinite(lng)
      ? lng
      : secObj?.center.lng ?? distObj?.center.lng ?? ATLAS_STORE_ORIGIN.lng;

  const distanceKm = calculateHaversineKm(
    ATLAS_STORE_ORIGIN.lat,
    ATLAS_STORE_ORIGIN.lng,
    resolvedLat,
    resolvedLng
  );

  const customFees = parseDeliveryZoneFees(settings.delivery_zone_fees_json);
  const sectorKey = sector ? `${district}::${sector}` : '';
  const hasSectorOverride = Boolean(sectorKey && customFees[sectorKey] !== undefined);
  const hasDistrictOverride = customFees[district] !== undefined;

  const isKigali = distObj ? distObj.zoneType === 'kigali' : ['Nyarugenge', 'Gasabo', 'Kicukiro'].includes(district);
  const defaultKigaliFee = Number(settings.delivery_fee_kigali ?? 2500) || 2500;
  const defaultUpcountryFee = Number(settings.delivery_fee_upcountry ?? 6000) || 6000;
  const freeRadiusKm = Math.max(0, Number(settings.delivery_free_radius_km ?? 3));
  const perKmRate = Math.max(0, Number(settings.delivery_per_km_rate ?? 300));

  let baseZoneFee = isKigali ? defaultKigaliFee : defaultUpcountryFee;
  let zoneLabel = isKigali ? `${district} (Kigali Zone)` : `${district} (Upcountry Zone)`;

  if (hasSectorOverride) {
    baseZoneFee = customFees[sectorKey];
    zoneLabel = `${district} · ${sector} (Custom Area Fee)`;
  } else if (hasDistrictOverride) {
    baseZoneFee = customFees[district];
    zoneLabel = `${district} (Custom District Fee)`;
  }

  let distanceSurcharge = 0;
  if (!hasSectorOverride && perKmRate > 0) {
    if (isKigali) {
      const extraKm = Math.max(0, distanceKm - freeRadiusKm);
      distanceSurcharge = Math.round((extraKm * perKmRate) / 100) * 100;
    } else if (distObj && typeof lat === 'number' && typeof lng === 'number') {
      // For upcountry deliveries, baseZoneFee covers inter-district highway transport to the district center;
      // add local last-mile surcharge only if pinned > 5km outside the district center
      const lastMileKm = calculateHaversineKm(distObj.center.lat, distObj.center.lng, lat, lng);
      const extraLastMile = Math.max(0, lastMileKm - 5);
      distanceSurcharge = Math.min(5000, Math.round((extraLastMile * perKmRate) / 100) * 100);
    }
  }

  const fee = Math.max(0, Math.round(baseZoneFee + distanceSurcharge));

  return {
    fee,
    baseZoneFee,
    distanceKm,
    distanceSurcharge,
    freeRadiusKm,
    perKmRate,
    zoneLabel,
    isCustomZoneFee: hasSectorOverride || hasDistrictOverride,
    resolvedLat,
    resolvedLng
  };
}

// ==========================================
// 3-STEP CHECKOUT KIGALI LOCATIONS & BOUNDARY
// ==========================================

export const DEFAULT_CHECKOUT_LOCATIONS: {
  Nyarugenge: string[];
  Gasabo: string[];
  Kicukiro: string[];
  'Outside Kigali': string[];
} = {
  Nyarugenge: [
    'Nyarugenge',
    'Nyamirambo',
    'Kimisagara',
    'Kigali',
    'Muhima',
    'Gitega',
    'Kanyinya',
    'Mageragere'
  ],
  Gasabo: [
    'Remera',
    'Kacyiru',
    'Kimironko',
    'Kinyinya',
    'Gisozi',
    'Kimihurura',
    'Gatsata',
    'Jali',
    'Bumbogo'
  ],
  Kicukiro: [
    'Kicukiro',
    'Gatenga',
    'Kanombe',
    'Kagarama',
    'Niboye',
    'Gikondo',
    'Masaka',
    'Gahanga'
  ],
  'Outside Kigali': ['Musanze', 'Rubavu', 'Huye', 'Rusizi', 'Other']
};

export const KIGALI_DISTRICTS = ['Nyarugenge', 'Gasabo', 'Kicukiro'] as const;

export const KIGALI_BOUNDING_BOX = {
  south: -2.075,
  north: -1.785,
  west: 29.978,
  east: 30.285
};

/**
 * Multi-vertex polygon tracing Kigali City administrative perimeter
 * (Nyarugenge, Gasabo, Kicukiro) excluding Ruyenzi/Kamonyi to the west,
 * Bugesera/Nyamata to the south, Rulindo to the north, and Rwamagana to the east.
 */
export const KIGALI_POLYGON_VERTICES: Coordinates[] = [
  { lat: -1.835, lng: 30.025 }, // NW Jali
  { lat: -1.795, lng: 30.125 }, // N Rutunga / Nduba
  { lat: -1.845, lng: 30.245 }, // NE Gikomero
  { lat: -1.945, lng: 30.275 }, // E Rusororo / Kabuga
  { lat: -2.025, lng: 30.245 }, // SE Masaka
  { lat: -2.068, lng: 30.125 }, // S Gahanga
  { lat: -2.045, lng: 30.015 }, // SW Mageragere (N of Nyabarongo)
  { lat: -1.975, lng: 29.988 }, // W Kigali Sector (E of Ruyenzi)
  { lat: -1.902, lng: 29.985 }, // NW Kanyinya / Nzove
  { lat: -1.835, lng: 30.025 }
];

export function isPointInsidePolygon(point: Coordinates, polygon: Coordinates[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat;
    const yi = polygon[i].lng;
    const xj = polygon[j].lat;
    const yj = polygon[j].lng;

    const intersect =
      yi > point.lng !== yj > point.lng &&
      point.lat < ((xj - xi) * (point.lng - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const OUTSIDE_PROVINCE_OR_DISTRICT_HINTS = [
  'kamonyi',
  'ruyenzi',
  'muhanga',
  'bugesera',
  'nyamata',
  'rwamagana',
  'rulindo',
  'gicumbi',
  'musanze',
  'rubavu',
  'huye',
  'rusizi',
  'eastern province',
  'southern province',
  'northern province',
  'western province'
];

export function isCoordinateInKigali(
  lat: number,
  lng: number,
  geocodeMetadata?: {
    district?: string;
    province?: string;
    city?: string;
    formattedAddress?: string;
  }
): { inside: boolean; reason?: string } {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { inside: false, reason: 'Invalid GPS coordinates.' };
  }

  // First check administrative labels from geocoding if available
  if (geocodeMetadata) {
    const combined = [
      geocodeMetadata.district || '',
      geocodeMetadata.province || '',
      geocodeMetadata.city || ''
    ]
      .join(' ')
      .toLowerCase();

    for (const hint of OUTSIDE_PROVINCE_OR_DISTRICT_HINTS) {
      if (combined.includes(hint) && !combined.includes('kigali')) {
        return {
          inside: false,
          reason: `Geocoded area (${geocodeMetadata.district || geocodeMetadata.province || hint}) is outside Kigali.`
        };
      }
    }
    if (geocodeMetadata.district && ['Nyarugenge', 'Gasabo', 'Kicukiro'].includes(geocodeMetadata.district)) {
      // Still verify polygon/bounding box so distant spoofed points are caught
      if (
        lat >= KIGALI_BOUNDING_BOX.south &&
        lat <= KIGALI_BOUNDING_BOX.north &&
        lng >= KIGALI_BOUNDING_BOX.west &&
        lng <= KIGALI_BOUNDING_BOX.east
      ) {
        return { inside: true };
      }
    }
  }

  // Geometric boundary check (does NOT rely on map center)
  const inBox =
    lat >= KIGALI_BOUNDING_BOX.south &&
    lat <= KIGALI_BOUNDING_BOX.north &&
    lng >= KIGALI_BOUNDING_BOX.west &&
    lng <= KIGALI_BOUNDING_BOX.east;

  if (!inBox || !isPointInsidePolygon({ lat, lng }, KIGALI_POLYGON_VERTICES)) {
    return {
      inside: false,
      reason: 'Selected coordinates fall outside the Kigali delivery boundary.'
    };
  }

  return { inside: true };
}

export function buildGoogleMapsPinLink(lat?: number | null, lng?: number | null): string | null {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function inferNearestKigaliDistrictAndSector(lat: number, lng: number): {
  district: 'Nyarugenge' | 'Gasabo' | 'Kicukiro';
  sector: string;
} {
  let bestDistrict: 'Nyarugenge' | 'Gasabo' | 'Kicukiro' = 'Nyarugenge';
  let bestSector = 'Nyarugenge';
  let minDistance = Infinity;

  const targetLocations = DEFAULT_CHECKOUT_LOCATIONS;
  for (const dName of KIGALI_DISTRICTS) {
    const distObj = getRwandaDistrict(dName);
    if (!distObj) continue;
    const allowedSectors = new Set(targetLocations[dName]);
    for (const sec of distObj.sectors) {
      if (!allowedSectors.has(sec.name)) continue;
      const dist = calculateHaversineKm(lat, lng, sec.center.lat, sec.center.lng);
      if (dist < minDistance) {
        minDistance = dist;
        bestDistrict = dName;
        bestSector = sec.name;
      }
    }
  }

  return { district: bestDistrict, sector: bestSector };
}

