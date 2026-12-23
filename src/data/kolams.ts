export type CollectionSlug =
  | 'floral-kolams'
  | 'geometric-kolams'
  | 'colourful-mandalas'
  | 'traditional-rangolis'
  | 'special-creations';

export interface PaletteSwatch {
  name: string;
  hex: string;
}

export interface KolamArtwork {
  id: string;
  plate: string;
  image: string;
  alt: string;
  /** Editorial descriptive label based on visible motifs — not a verified historical title. */
  title: string;
  /** Editorial Tamil descriptive label based on visible motifs. */
  tamilTitle: string;
  collection: CollectionSlug;
  collectionLabel: string;
  orientation: 'landscape' | 'portrait';
  width: number;
  height: number;
  /** Visual observation of colours and forms visible in the photograph. */
  observation: string;
  /** Clearly distinguishes editorial labels from verified archival records. */
  metadataStatus: string;
  /** Authentic Margazhi year/season placeholder until verified by family records. */
  recordedYear: string;
  /** Dominant hues visually sampled from the original photograph. */
  palette: PaletteSwatch[];
  featuredInHero?: boolean;
}

export interface ArtCollection {
  slug: CollectionSlug;
  title: string;
  tamilTitle: string;
  description: string;
  coverImage: string;
  coverAlt: string;
  aspectRatio: string;
  accentColor: string;
}

export const KOLAM_ARTWORKS: KolamArtwork[] = [
  {
    id: 'kolam-02',
    plate: 'Plate I',
    image: '/images/kolam-02.jpg',
    alt: 'A lotus rangoli in deep maroon and golden yellow resting on a peacock-green circle, framed by saffron scallops, blue petals, and flowing white spiral flourishes.',
    title: 'Lotus in Peacock Green',
    tamilTitle: 'தாமரை வண்ணக் கோலம்',
    collection: 'special-creations',
    collectionLabel: 'Special Creations',
    orientation: 'landscape',
    width: 1600,
    height: 1229,
    observation:
      'A layered maroon-and-yellow lotus motif rests inside a peacock-green circle, encircled by warm ochre scalloped arches, blue outer petals, and white spiral strokes.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Peacock Green', hex: '#285C50' },
      { name: 'Deep Maroon', hex: '#7E2B3E' },
      { name: 'Warm Ochre', hex: '#C98A3A' },
      { name: 'Cobalt Blue', hex: '#1E6EA5' },
      { name: 'Chalk White', hex: '#EFEAE2' },
    ],
    featuredInHero: true,
  },
  {
    id: 'kolam-01',
    plate: 'Plate II',
    image: '/images/kolam-01.jpg',
    alt: 'A symmetrical eight-petal mandala kolam with maroon, cobalt blue, yellow, pink, purple, and emerald green pigments surrounded by white wave arcs.',
    title: 'Eight-Petal Colour Mandala',
    tamilTitle: 'எட்டிதழ் வண்ண மண்டலம்',
    collection: 'colourful-mandalas',
    collectionLabel: 'Colourful Mandalas',
    orientation: 'landscape',
    width: 1600,
    height: 1200,
    observation:
      'Eight alternating violet and emerald outer petals surround a golden scalloped ring and maroon-blue center, finished with pink inner buds, crimson teardrops, and white concentric arcs.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Crimson Maroon', hex: '#8C2438' },
      { name: 'Turmeric Yellow', hex: '#C9B126' },
      { name: 'Emerald Green', hex: '#218A5A' },
      { name: 'Royal Violet', hex: '#4B3278' },
      { name: 'Rose Pink', hex: '#D86C96' },
    ],
    featuredInHero: true,
  },
  {
    id: 'kolam-03',
    plate: 'Plate III',
    image: '/images/kolam-03.jpg',
    alt: 'A freehand bouquet of blue, pink, maroon, and purple flowers with leafy green accents and white curling tendrils.',
    title: 'Cluster of Coloured Blossoms',
    tamilTitle: 'மலர்க் கொத்துக் கோலம்',
    collection: 'floral-kolams',
    collectionLabel: 'Floral Kolams',
    orientation: 'portrait',
    width: 774,
    height: 1032,
    observation:
      'Freehand flowers in deep blue, rose pink, maroon, and plum cluster together alongside veined green leaves, white curling vines, and smaller radiating blossom motifs.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Indigo Blue', hex: '#204684' },
      { name: 'Rose Pink', hex: '#D95E92' },
      { name: 'Deep Maroon', hex: '#6C2232' },
      { name: 'Leaf Green', hex: '#4D6D2D' },
      { name: 'Warm Gold', hex: '#C99838' },
    ],
  },
  {
    id: 'kolam-05',
    plate: 'Plate IV',
    image: '/images/kolam-05.jpg',
    alt: 'A six-pointed hexagonal geometric rangoli featuring an orange star center, deep teal-blue inner petals, crimson outer blossoms, and pink corner flowers.',
    title: 'Hexagonal Star & Crimson Petals',
    tamilTitle: 'அறுகோண மலர் ரங்கோலி',
    collection: 'geometric-kolams',
    collectionLabel: 'Geometric Kolams',
    orientation: 'portrait',
    width: 1200,
    height: 1600,
    observation:
      'Six-fold symmetry anchors an orange star center dotted with a small yellow bloom, framed by deep teal-blue inner petals, flared crimson shapes, and six pale pink outer flowers.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Saffron Orange', hex: '#D96C2B' },
      { name: 'Deep Teal', hex: '#184F68' },
      { name: 'Crimson Red', hex: '#981F30' },
      { name: 'Blush Pink', hex: '#E489B6' },
      { name: 'Marigold Yellow', hex: '#DFBE2B' },
    ],
    featuredInHero: true,
  },
  {
    id: 'kolam-04',
    plate: 'Plate V',
    image: '/images/kolam-04.jpg',
    alt: 'A radial traditional rangoli with a yellow crosshatched center, green inner petals, pointed sunshine-yellow outer petals tipped with green dots, and white-orange arches.',
    title: 'Yellow & Green Radial Rangoli',
    tamilTitle: 'மஞ்சள் கதிர் ரங்கோலி',
    collection: 'traditional-rangolis',
    collectionLabel: 'Traditional Rangolis',
    orientation: 'portrait',
    width: 1200,
    height: 1600,
    observation:
      'A crosshatched yellow-and-green center encircled in orange radiates outward through rounded green petals, pointed yellow petals tipped with green dots, and white-and-orange loops.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Bright Yellow', hex: '#D9C826' },
      { name: 'Parrot Green', hex: '#67A136' },
      { name: 'Vermilion Orange', hex: '#D95D2B' },
      { name: 'Chalk White', hex: '#F0ECE4' },
    ],
  },
  {
    id: 'kolam-06',
    plate: 'Plate VI',
    image: '/images/kolam-06.jpg',
    alt: 'A graceful five-petal orange flower with golden stamens encircled by swirling green paisley leaves and white cloud motifs with crimson centers.',
    title: 'Orange Bloom & Emerald Paisleys',
    tamilTitle: 'செம்பருத்தி இலைக் கோலம்',
    collection: 'floral-kolams',
    collectionLabel: 'Floral Kolams',
    orientation: 'portrait',
    width: 1200,
    height: 1600,
    observation:
      'A five-petal orange bloom streaked with yellow lines sits at the heart of sweeping emerald-and-lime curved leaves, surrounded by scalloped white motifs dotted in red.',
    metadataStatus: 'Editorial description · Original name not recorded',
    recordedYear: 'Not yet recorded',
    palette: [
      { name: 'Warm Orange', hex: '#D36B2C' },
      { name: 'Emerald Green', hex: '#1F7A46' },
      { name: 'Lime Green', hex: '#72B337' },
      { name: 'Kumkum Red', hex: '#B82B3A' },
      { name: 'Chalk White', hex: '#F1ECE4' },
    ],
  },
];

export const ART_COLLECTIONS: ArtCollection[] = [
  {
    slug: 'special-creations',
    title: 'Special Creations',
    tamilTitle: 'சிறப்புப் படைப்புகள்',
    description:
      'Layered centrepiece compositions distinguished by balanced motifs and rich pigment contrast.',
    coverImage: '/images/kolam-02.jpg',
    coverAlt: 'Lotus kolam on deep peacock-green circle',
    aspectRatio: '1600 / 1229',
    accentColor: '#285C50',
  },
  {
    slug: 'colourful-mandalas',
    title: 'Colourful Mandalas',
    tamilTitle: 'வண்ண மண்டலங்கள்',
    description:
      'Concentric circular forms filled with jewel-toned pigments and rhythmic scalloped borders.',
    coverImage: '/images/kolam-01.jpg',
    coverAlt: 'Vibrant symmetrical mandala kolam',
    aspectRatio: '1600 / 1200',
    accentColor: '#702C38',
  },
  {
    slug: 'floral-kolams',
    title: 'Floral Kolams',
    tamilTitle: 'மலர் கோலங்கள்',
    description:
      'Freehand blossoms, curved leaves, and curling tendrils inspired by living flowers.',
    coverImage: '/images/kolam-03.jpg',
    coverAlt: 'Freehand floral bouquet kolam with green leaves',
    aspectRatio: '3 / 4',
    accentColor: '#702C38',
  },
  {
    slug: 'geometric-kolams',
    title: 'Geometric Kolams',
    tamilTitle: 'வடிவியல் கோலங்கள்',
    description:
      'Poised symmetry built on radiating stars, measured divisions, and clean proportion.',
    coverImage: '/images/kolam-05.jpg',
    coverAlt: 'Six-pointed hexagonal star rangoli',
    aspectRatio: '3 / 4',
    accentColor: '#285C50',
  },
  {
    slug: 'traditional-rangolis',
    title: 'Traditional Rangolis',
    tamilTitle: 'பாரம்பரிய ரங்கோலி',
    description:
      'Bright yellow, leaf-green, and orange radial motifs echoing classic festive colour harmonies.',
    coverImage: '/images/kolam-04.jpg',
    coverAlt: 'Traditional yellow and green radial rangoli',
    aspectRatio: '3 / 4',
    accentColor: '#C49A58',
  },
];
