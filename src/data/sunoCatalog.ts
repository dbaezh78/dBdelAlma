import type { StylePreset, SunoTag, SunoTagCategory } from '../types';

export const CATEGORY_META: Record<
  SunoTagCategory,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    dotClass: string;
    editorTextClass: string;
  }
> = {
  estructura: {
    label: 'Estructura de la canción',
    shortLabel: 'Estructura',
    description: 'Le indica a Suno en qué parte de la canción está (verso, coro, puente, final).',
    badgeClass: 'bg-sky-50 text-[#0088c2] border-sky-200 font-bold',
    dotClass: 'bg-[#0095d5]',
    editorTextClass: 'text-[#0095d5] font-bold',
  },
  voz: {
    label: 'Voz e interpretación',
    shortLabel: 'Voz y Estilo',
    description: 'Define cómo debe cantar el intérprete: tono, emoción, fraseo, coros o vibrato.',
    badgeClass: 'bg-orange-50 text-[#d9621f] border-orange-200 italic',
    dotClass: 'bg-[#e06c28]',
    editorTextClass: 'text-[#e06c28] italic',
  },
  pausas: {
    label: 'Pausas, ritmo y dinámica',
    shortLabel: 'Pausas y Dinámica',
    description: 'Controla silencios, respiros, subidas de energía, cortes y cambios de intensidad.',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 font-medium',
    dotClass: 'bg-violet-600',
    editorTextClass: 'text-violet-700 font-medium',
  },
  instrumentos: {
    label: 'Instrumentos y solos',
    shortLabel: 'Instrumentos',
    description: 'Pide instrumentos específicos, entradas de guitarra, bongó, güira, piano o solos.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 italic',
    dotClass: 'bg-emerald-600',
    editorTextClass: 'text-emerald-700 italic font-medium',
  },
  efectos: {
    label: 'Ambiente y producción',
    shortLabel: 'Ambiente',
    description: 'Agrega atmósfera de estudio, sonido en vivo, eco, aplausos o texturas.',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 italic',
    dotClass: 'bg-rose-600',
    editorTextClass: 'text-rose-700 italic',
  },
  personalizada: {
    label: 'Mis etiquetas guardadas',
    shortLabel: 'Mis Etiquetas',
    description: 'Etiquetas personalizadas que guardaste (por ejemplo, de Gemini) en dBdelAlma.',
    badgeClass: 'bg-orange-50 text-[#d9621f] border-orange-200 italic',
    dotClass: 'bg-[#e06c28]',
    editorTextClass: 'text-[#e06c28] italic',
  },
};

export const BUILTIN_SUNO_TAGS: SunoTag[] = [
  // ===================== ESTRUCTURA =====================
  {
    id: 'struct-intro',
    labelEs: 'Introducción (Intro)',
    tagEn: '[Intro]',
    descriptionEs:
      'Inicia la canción con música instrumental antes de que entre la voz. Ideal para presentar el ritmo y la guitarra.',
    category: 'estructura',
    keywords: ['intro', 'inicio', 'comienzo', 'entrada', 'empezar', 'introduccion'],
  },
  {
    id: 'struct-verse-1',
    labelEs: 'Estrofa / Verso 1',
    tagEn: '[Verse 1]',
    descriptionEs:
      'Primera estrofa de la canción. Normalmente tiene una melodía más calmada que cuenta el inicio de la historia.',
    category: 'estructura',
    keywords: ['verso', 'estrofa', 'verse', 'primera', 'parte 1'],
  },
  {
    id: 'struct-verse-2',
    labelEs: 'Estrofa / Verso 2',
    tagEn: '[Verse 2]',
    descriptionEs:
      'Segunda estrofa. Mantiene una melodía parecida al Verso 1 pero suele sumar un poco más de acompañamiento.',
    category: 'estructura',
    keywords: ['verso 2', 'estrofa 2', 'verse', 'segunda'],
  },
  {
    id: 'struct-pre-chorus',
    labelEs: 'Pre-Coro (Preparación)',
    tagEn: '[Pre-Chorus]',
    descriptionEs:
      'Sección corta que sube la emoción y prepara el terreno justo antes de que explote el Coro.',
    category: 'estructura',
    keywords: ['precoro', 'pre-coro', 'preparacion', 'subida', 'pre chorus'],
  },
  {
    id: 'struct-chorus',
    labelEs: 'Coro / Estribillo',
    tagEn: '[Chorus]',
    descriptionEs:
      'La parte principal, más pegajosa y emotiva de la canción. Suno eleva la voz y hace la melodía más memorable.',
    category: 'estructura',
    keywords: ['coro', 'estribillo', 'chorus', 'principal', 'pegajoso'],
  },
  {
    id: 'struct-post-chorus',
    labelEs: 'Post-Coro (Remate del coro)',
    tagEn: '[Post-Chorus]',
    descriptionEs:
      'Frase corta o melodía pegajosa justo después del coro para cerrar la energía antes de volver a un verso.',
    category: 'estructura',
    keywords: ['postcoro', 'post-coro', 'remate', 'despues del coro'],
  },
  {
    id: 'struct-bridge',
    labelEs: 'Puente musical (Bridge)',
    tagEn: '[Bridge]',
    descriptionEs:
      'Cambia la melodía y los acordes para darle frescura y drama a la canción antes del coro final.',
    category: 'estructura',
    keywords: ['puente', 'bridge', 'cambio', 'contraste'],
  },
  {
    id: 'struct-mambo',
    labelEs: 'Mambo / Interludio bailable',
    tagEn: '[Mambo Section]',
    descriptionEs:
      'Muy usado en bachata, merengue y salsa: sube el ritmo y deja brillar el requinto, bongó, güira o metales.',
    category: 'estructura',
    keywords: ['mambo', 'bachata', 'merengue', 'salsa', 'baile', 'interludio', 'derecho', 'majao'],
  },
  {
    id: 'struct-instrumental',
    labelEs: 'Interludio instrumental',
    tagEn: '[Instrumental Interlude]',
    descriptionEs:
      'La voz descansa por varios compases mientras los instrumentos llevan la melodía.',
    category: 'estructura',
    keywords: ['interludio', 'instrumental', 'sin voz', 'musica sola'],
  },
  {
    id: 'struct-outro',
    labelEs: 'Cierre / Outro',
    tagEn: '[Outro]',
    descriptionEs:
      'Indica a Suno que la canción está llegando a su final y debe empezar a cerrar suavemente o concluir.',
    category: 'estructura',
    keywords: ['outro', 'final', 'cierre', 'terminar', 'despedida'],
  },
  {
    id: 'struct-fade-out',
    labelEs: 'Desvanecer al final (Fade Out)',
    tagEn: '[Fade Out]',
    descriptionEs:
      'El volumen va bajando poco a poco hasta desaparecer suavemente al terminar la canción.',
    category: 'estructura',
    keywords: ['fade', 'desvanecer', 'bajar volumen', 'final suave'],
  },
  {
    id: 'struct-big-finish',
    labelEs: 'Gran final emotivo',
    tagEn: '[Big Finish]',
    descriptionEs:
      'Cierra la canción en lo más alto, con fuerza vocal e instrumental y un acorde final rotundo.',
    category: 'estructura',
    keywords: ['gran final', 'final fuerte', 'cierre epico', 'big finish'],
  },
  {
    id: 'struct-end',
    labelEs: 'Fin exacto (Stop final)',
    tagEn: '[End]',
    descriptionEs:
      'Le avisa a Suno que corte la canción limpia y definitivamente para que no siga improvisando.',
    category: 'estructura',
    keywords: ['end', 'fin', 'terminar ya', 'cortar'],
  },

  // ===================== PAUSAS Y DINÁMICA =====================
  {
    id: 'dyn-pause',
    labelEs: 'Pausa',
    tagEn: '[pause]',
    descriptionEs:
      'Hace una pausa limpia en la voz o en la música para darle aire y sentimiento a la siguiente frase.',
    category: 'pausas',
    keywords: ['pausa', 'pause', 'esperar', 'detener', 'respiro'],
  },
  {
    id: 'dyn-beat-rest',
    labelEs: 'Descanso de un tiempo (Beat rest)',
    tagEn: '[beat rest]',
    descriptionEs:
      'Hace un respiro rítmico exacto de un pulso musical al final del verso sin perder el compás.',
    category: 'pausas',
    keywords: ['beat rest', 'descanso', 'tiempo', 'pulso', 'pausa', 'compas', 'rest'],
  },
  {
    id: 'dyn-short-pause',
    labelEs: 'Pausa breve',
    tagEn: '[Short Pause]',
    descriptionEs:
      'Un respiro muy corto entre una frase y otra, ideal para fraseo romántico y claro.',
    category: 'pausas',
    keywords: ['pausa corta', 'pausa breve', 'short pause', 'respiro'],
  },
  {
    id: 'dyn-dramatic-pause',
    labelEs: 'Pausa dramática',
    tagEn: '[Dramatic Pause]',
    descriptionEs:
      'Detiene la música con intención emotiva justo antes de una frase clave o la entrada del coro.',
    category: 'pausas',
    keywords: ['pausa dramatica', 'dramatic pause', 'tension', 'suspenso', 'silencio'],
  },
  {
    id: 'dyn-break',
    labelEs: 'Corte musical (Break)',
    tagEn: '[Break]',
    descriptionEs:
      'Corta el ritmo de golpe por uno o dos tiempos (muy sabroso en bachata/salsa antes de retomar el golpe).',
    category: 'pausas',
    keywords: ['corte', 'break', 'paron', 'golpe', 'detencion'],
  },
  {
    id: 'dyn-silence',
    labelEs: 'Silencio total momentáneo',
    tagEn: '[Brief Silence]',
    descriptionEs:
      'Deja un instante de silencio casi absoluto antes de reanudar la interpretación.',
    category: 'pausas',
    keywords: ['silencio', 'silence', 'callar', 'nada', 'pausa'],
  },
  {
    id: 'dyn-breath',
    labelEs: 'Respiro audible del cantante',
    tagEn: '[Soft Breath]',
    descriptionEs:
      'Hace que la voz suene más humana e íntima tomando un pequeño respiro antes de cantar.',
    category: 'pausas',
    keywords: ['respiro', 'respiracion', 'breath', 'suspiro', 'humano'],
  },
  {
    id: 'dyn-build-up',
    labelEs: 'Subida de intensidad (Build Up)',
    tagEn: '[Build Up]',
    descriptionEs:
      'Aumenta poco a poco la fuerza de los instrumentos y la percusión para preparar un momento grande.',
    category: 'pausas',
    keywords: ['subida', 'crecer', 'crescendo', 'energia', 'build up', 'intensidad'],
  },
  {
    id: 'dyn-drop',
    labelEs: 'Caída / Entrada fuerte (Drop)',
    tagEn: '[Drop]',
    descriptionEs:
      'Después de una pausa o subida, entra todo el ritmo con fuerza de golpe.',
    category: 'pausas',
    keywords: ['drop', 'caida', 'explosion', 'entra el ritmo', 'golpe'],
  },
  {
    id: 'dyn-soft',
    labelEs: 'Suave e íntimo',
    tagEn: '[Soft and Intimate]',
    descriptionEs:
      'Baja el volumen de la banda y vuelve la interpretación cercana, cálida y delicada.',
    category: 'pausas',
    keywords: ['suave', 'intimo', 'bajito', 'delicado', 'soft', 'romantico'],
  },
  {
    id: 'dyn-acappella',
    labelEs: 'A capela (Solo voz)',
    tagEn: '[A Cappella]',
    descriptionEs:
      'Calla todos los instrumentos para que quede únicamente la voz cantando una frase memorable.',
    category: 'pausas',
    keywords: ['acapela', 'a capella', 'solo voz', 'sin instrumentos', 'desnuda'],
  },
  {
    id: 'dyn-slow-down',
    labelEs: 'Bajar la velocidad (Ritardando)',
    tagEn: '[Slow Down]',
    descriptionEs:
      'Hace el tempo un poco más lento, ideal para un cierre romántico o una frase muy sentida.',
    category: 'pausas',
    keywords: ['lento', 'despacio', 'slow', 'ritardando', 'frenar', 'velocidad'],
  },

  // ===================== INSTRUMENTOS =====================
  {
    id: 'inst-requinto',
    labelEs: 'Guitarra Requinto (Bachata)',
    tagEn: '[Bachata Requinto Guitar]',
    descriptionEs:
      'Pide el sonido brillante, agudo y arpegiado de la guitarra requinto dominicana típica de la bachata.',
    category: 'instrumentos',
    keywords: ['guitarra', 'requinto', 'bachata', 'dominicana', 'punteo', 'cuerdas'],
  },
  {
    id: 'inst-requinto-solo',
    labelEs: 'Solo de Requinto (Bachata)',
    tagEn: '[Melodic Bachata Requinto Guitar Solo]',
    descriptionEs:
      'Un solo expresivo de guitarra requinto con trinos y adornos románticos mientras la voz descansa.',
    category: 'instrumentos',
    keywords: ['solo', 'guitarra', 'requinto', 'bachata', 'punteo'],
  },
  {
    id: 'inst-acoustic-guitar',
    labelEs: 'Guitarra acústica',
    tagEn: '[Acoustic Guitar]',
    descriptionEs:
      'Acompañamiento cálido de guitarra acústica (cuerdas de acero o madera natural).',
    category: 'instrumentos',
    keywords: ['guitarra', 'acustica', 'acoustic guitar', 'cuerdas'],
  },
  {
    id: 'inst-nylon-guitar',
    labelEs: 'Guitarra española / de nylon',
    tagEn: '[Warm Nylon Spanish Guitar]',
    descriptionEs:
      'Guitarra clásica de cuerdas de nylon, muy dulce y romántica para boleros, baladas y bachata tradicional.',
    category: 'instrumentos',
    keywords: ['guitarra', 'española', 'nylon', 'clasica', 'bolero', 'segunda guitarra'],
  },
  {
    id: 'inst-guitar-solo',
    labelEs: 'Solo de guitarra',
    tagEn: '[Guitar Solo]',
    descriptionEs:
      'Sección instrumental donde la guitarra toma el protagonismo melódico.',
    category: 'instrumentos',
    keywords: ['guitarra', 'solo', 'guitar solo', 'punteo'],
  },
  {
    id: 'inst-electric-guitar-solo',
    labelEs: 'Solo de guitarra eléctrica',
    tagEn: '[Expressive Electric Guitar Solo]',
    descriptionEs:
      'Solo de guitarra eléctrica con fuerza y sentimiento, ideal para balada rock, pop o bachata moderna.',
    category: 'instrumentos',
    keywords: ['guitarra', 'electrica', 'solo', 'rock'],
  },
  {
    id: 'inst-bongo',
    labelEs: 'Bongó (Entrada / Ritmo)',
    tagEn: '[Crisp Bongo Rhythm]',
    descriptionEs:
      'Destaca el golpe cálido y definido del bongó caribeño llevando la cadencia.',
    category: 'instrumentos',
    keywords: ['bongo', 'bongos', 'percusion', 'bachata', 'salsa', 'bolero', 'ritmo'],
  },
  {
    id: 'inst-bongo-solo',
    labelEs: 'Solo de Bongó',
    tagEn: '[Energetic Bongo Solo]',
    descriptionEs:
      'Deja al bongó improvisar repiques y golpes rápidos con sabor tropical.',
    category: 'instrumentos',
    keywords: ['bongo', 'solo', 'repique', 'percusion', 'bachata'],
  },
  {
    id: 'inst-guira-bongo',
    labelEs: 'Bongó y Güira dominicana',
    tagEn: '[Bongo and Metallic Güira Groove]',
    descriptionEs:
      'Combina el rasgueo metálico brillante de la güira con el repique del bongó, base esencial de la bachata.',
    category: 'instrumentos',
    keywords: ['guira', 'güira', 'bongo', 'bachata', 'merengue', 'dominicano', 'percusion'],
  },
  {
    id: 'inst-tambora-guira',
    labelEs: 'Tambora y Güira (Merengue)',
    tagEn: '[Driving Tambora and Güira Percussion]',
    descriptionEs:
      'Percusión tradicional de merengue dominicano con tambora marcada y güira chispeante.',
    category: 'instrumentos',
    keywords: ['tambora', 'guira', 'güira', 'merengue', 'dominicano', 'percusion'],
  },
  {
    id: 'inst-congas',
    labelEs: 'Congas',
    tagEn: '[Warm Conga Percussion]',
    descriptionEs:
      'Agrega tumbadoras/congas suaves o sabrosas para darle cuerpo tropical al ritmo.',
    category: 'instrumentos',
    keywords: ['congas', 'tumbadora', 'percusion', 'salsa', 'latino'],
  },
  {
    id: 'inst-bass',
    labelEs: 'Bajo profundo y sabroso',
    tagEn: '[Warm Deep Bass Groove]',
    descriptionEs:
      'Resalta el bajo eléctrico tumbado o melódico que le da piso y cadencia bailable al tema.',
    category: 'instrumentos',
    keywords: ['bajo', 'bass', 'tumbao', 'grave', 'ritmo'],
  },
  {
    id: 'inst-piano',
    labelEs: 'Piano suave',
    tagEn: '[Soft Emotional Piano]',
    descriptionEs:
      'Acompañamiento de piano delicado y romántico, perfecto para baladas o intros sentimentales.',
    category: 'instrumentos',
    keywords: ['piano', 'teclado', 'balada', 'suave'],
  },
  {
    id: 'inst-piano-montuno',
    labelEs: 'Piano montuno (Salsa / Tropical)',
    tagEn: '[Rhythmic Latin Piano Montuno]',
    descriptionEs:
      'Patrón rítmico clásico de piano latino que le da sabor bailable de salsa o son.',
    category: 'instrumentos',
    keywords: ['piano', 'montuno', 'salsa', 'son', 'latino'],
  },
  {
    id: 'inst-accordion',
    labelEs: 'Acordeón típico',
    tagEn: '[Bright Dominican Accordion Solo]',
    descriptionEs:
      'Sonido alegre y vibrante de acordeón, ideal para merengue típico (perico ripiao) o vallenato.',
    category: 'instrumentos',
    keywords: ['acordeon', 'tipico', 'perico ripiao', 'merengue', 'vallenato'],
  },
  {
    id: 'inst-saxophone',
    labelEs: 'Solo de Saxofón',
    tagEn: '[Warm Romantic Saxophone Solo]',
    descriptionEs:
      'Saxofón dulce y seductor para un momento romántico o un cierre nocturno.',
    category: 'instrumentos',
    keywords: ['saxofon', 'saxo', 'sax', 'viento', 'solo'],
  },
  {
    id: 'inst-trumpet',
    labelEs: 'Trompetas / Metales (Brass)',
    tagEn: '[Bright Latin Brass Section]',
    descriptionEs:
      'Sección de trompetas y trombones con golpe alegre para salsa, merengue o bolero orquestal.',
    category: 'instrumentos',
    keywords: ['trompeta', 'metales', 'brass', 'trombon', 'salsa', 'merengue'],
  },
  {
    id: 'inst-strings',
    labelEs: 'Cuerdas orquestales (Violines)',
    tagEn: '[Lush Romantic Strings]',
    descriptionEs:
      'Colchón suave de violines y violonchelos que eleva el sentimiento romántico y cinematográfico.',
    category: 'instrumentos',
    keywords: ['violines', 'cuerdas', 'orquesta', 'strings', 'romantico', 'bolero'],
  },
  {
    id: 'inst-drums-enter',
    labelEs: 'Entrada de batería / percusión',
    tagEn: '[Full Percussion Enters]',
    descriptionEs:
      'Marca el momento exacto en que entra toda la percusión después de un inicio solo con guitarra o piano.',
    category: 'instrumentos',
    keywords: ['bateria', 'percusion', 'entra', 'drums', 'ritmo'],
  },

  // ===================== VOZ E INTERPRETACIÓN =====================
  {
    id: 'voc-dominican-tenor-cibao',
    labelEs: 'Tenor Dominicano Galante (Estilo Cibao)',
    tagEn:
      '[Crystal-clear, velvety Dominican tenor vocal, deliberate galante phrasing with clean pauses at every line break, bright Cibao nasal resonance and controlled vibrato]',
    descriptionEs:
      'Tu fórmula vocal estrella: voz masculina de tenor dominicano cristalina y aterciopelada, fraseo galante y pausado con respiros limpios al final de cada línea, brillo nasal característico del Cibao y vibrato controlado.',
    category: 'voz',
    keywords: [
      'dominicano',
      'cibao',
      'tenor',
      'galante',
      'aterciopelada',
      'vibrato',
      'voz',
      'bachata',
      'pausas',
      'gemini',
    ],
  },
  {
    id: 'voc-male',
    labelEs: 'Voz masculina',
    tagEn: '[Male Vocal]',
    descriptionEs: 'Indica que esta sección la canta una voz masculina.',
    category: 'voz',
    keywords: ['hombre', 'masculina', 'voz', 'cantante', 'male'],
  },
  {
    id: 'voc-female',
    labelEs: 'Voz femenina',
    tagEn: '[Female Vocal]',
    descriptionEs: 'Indica que esta sección la canta una voz femenina.',
    category: 'voz',
    keywords: ['mujer', 'femenina', 'voz', 'cantante', 'female'],
  },
  {
    id: 'voc-duet',
    labelEs: 'Dúo (Hombre y Mujer juntos)',
    tagEn: '[Male and Female Duet]',
    descriptionEs: 'Ambas voces cantan juntas o armonizan en esta sección.',
    category: 'voz',
    keywords: ['duo', 'dueto', 'duet', 'dos voces', 'juntos'],
  },
  {
    id: 'voc-velvety-romantic',
    labelEs: 'Voz romántica aterciopelada',
    tagEn: '[Warm, Velvety Romantic Vocal]',
    descriptionEs:
      'Canto cálido, suave y elegante con sentimiento cercano, ideal para boleros y bachata rosa.',
    category: 'voz',
    keywords: ['romantica', 'aterciopelada', 'suave', 'calida', 'velvety', 'bolero'],
  },
  {
    id: 'voc-emotional-raspy',
    labelEs: 'Voz rasgada con sentimiento',
    tagEn: '[Passionate, Slightly Raspy Emotional Vocal]',
    descriptionEs:
      'Agrega un toque de desgarro y pasión genuina en la voz, ideal para letras de desamor o amargue.',
    category: 'voz',
    keywords: ['rasgada', 'amargue', 'sentimiento', 'desamor', 'pasion', 'raspy'],
  },
  {
    id: 'voc-spoken',
    labelEs: 'Hablado / Recitado (Spoken Word)',
    tagEn: '[Spoken Word, Intimate]',
    descriptionEs:
      'En lugar de cantar, el intérprete dice la frase hablada con tono íntimo y poético.',
    category: 'voz',
    keywords: ['hablado', 'recitado', 'declamado', 'spoken', 'poema', 'frase'],
  },
  {
    id: 'voc-whisper',
    labelEs: 'Susurrado',
    tagEn: '[Whispered]',
    descriptionEs: 'Canta o dice la línea casi en un susurro al oído.',
    category: 'voz',
    keywords: ['susurro', 'susurrado', 'bajito', 'whisper'],
  },
  {
    id: 'voc-falsetto',
    labelEs: 'Falsete suave (Notas altas)',
    tagEn: '[Smooth Falsetto]',
    descriptionEs: 'Sube a un registro agudo y sedoso, muy usado en adornos románticos.',
    category: 'voz',
    keywords: ['falsete', 'agudo', 'alto', 'falsetto'],
  },
  {
    id: 'voc-harmonies',
    labelEs: 'Armonías vocales / Segundas voces',
    tagEn: '[Rich Vocal Harmonies]',
    descriptionEs:
      'Agrega segundas voces armonizadas detrás de la voz principal para hacer el coro más grande y emotivo.',
    category: 'voz',
    keywords: ['armonias', 'coros', 'segunda voz', 'voces', 'harmonies'],
  },
  {
    id: 'voc-vibrato',
    labelEs: 'Vibrato controlado',
    tagEn: '[Controlled Vibrato]',
    descriptionEs:
      'Sostiene el final de las notas con una oscilación elegante y profesional sin exagerar.',
    category: 'voz',
    keywords: ['vibrato', 'sostenido', 'nota larga', 'elegante'],
  },
  {
    id: 'voc-adlibs',
    labelEs: 'Adornos vocales (Ad-libs)',
    tagEn: '[Soulful Vocal Ad-libs]',
    descriptionEs:
      'Permite al cantante hacer improvisaciones emotivas ("ay...", "mi amor...") al final del coro o del tema.',
    category: 'voz',
    keywords: ['adornos', 'adlibs', 'improvisacion', 'sentimiento', 'ay'],
  },

  // ===================== AMBIENTE Y EFECTOS =====================
  {
    id: 'fx-intimate-studio',
    labelEs: 'Sonido de estudio íntimo y limpio',
    tagEn: '[Clean, Intimate Studio Production]',
    descriptionEs:
      'Le pide a Suno mezcla cristalina, cercana y sin ruido, como una grabación profesional de estudio.',
    category: 'efectos',
    keywords: ['estudio', 'limpio', 'cristalino', 'calidad', 'produccion'],
  },
  {
    id: 'fx-reverb',
    labelEs: 'Eco suave / Reverberación',
    tagEn: '[Warm Vocal Reverb]',
    descriptionEs:
      'Añade amplitud y eco romántico a la voz para que suene espaciosa.',
    category: 'efectos',
    keywords: ['eco', 'reverb', 'reverberacion', 'espacio', 'efecto'],
  },
  {
    id: 'fx-live',
    labelEs: 'Ambiente en vivo (Concierto)',
    tagEn: '[Live Concert Atmosphere]',
    descriptionEs:
      'Le da la vibra cálida de una presentación en vivo frente al público.',
    category: 'efectos',
    keywords: ['vivo', 'live', 'concierto', 'publico', 'tarima'],
  },
  {
    id: 'fx-vinyl',
    labelEs: 'Textura de disco de vinilo antiguo',
    tagEn: '[Subtle Vintage Vinyl Warmth]',
    descriptionEs:
      'Toque nostálgico de disco clásico ideal para boleros vintage o introducciones románticas.',
    category: 'efectos',
    keywords: ['vinilo', 'antiguo', 'vintage', 'retro', 'clasico', 'nostalgia'],
  },
  {
    id: 'fx-applause',
    labelEs: 'Aplausos del público',
    tagEn: '[Warm Audience Applause]',
    descriptionEs: 'Agrega aplausos suaves al inicio o al final de la presentación.',
    category: 'efectos',
    keywords: ['aplausos', 'publico', 'applause', 'ovacion'],
  },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'style-bachata-clasica',
    labelEs: 'Bachata Romántica Dominicana',
    styleEn:
      'Traditional Dominican Bachata, warm requinto guitar, crisp bongo, metallic güira, deep bass groove, romantic male tenor vocal',
    descriptionEs: 'Sonido clásico y elegante de bachata del Cibao con requinto cristalino y bongó marcado.',
    category: 'genero',
  },
  {
    id: 'style-bachata-moderna',
    labelEs: 'Bachata Moderna / Sensual',
    styleEn:
      'Modern Sensual Bachata, clean electric requinto, smooth R&B-influenced bass, crisp bongo and güira, velvety Spanish male vocal, polished studio mix',
    descriptionEs: 'Bachata actual con mezcla moderna, bajos suaves y voz aterciopelada.',
    category: 'genero',
  },
  {
    id: 'style-bolero',
    labelEs: 'Bolero Clásico Romántico',
    styleEn:
      'Classic Latin Bolero, warm nylon Spanish guitar, soft bongo percussion, lush romantic strings, velvety male tenor vocal, intimate vintage production',
    descriptionEs: 'Bolero nostálgico con guitarra de nylon, bongó suave y cuerdas románticas.',
    category: 'genero',
  },
  {
    id: 'style-merengue-tipico',
    labelEs: 'Merengue Típico Dominicano',
    styleEn:
      'Dominican Merengue Típico, bright lively accordion, driving tambora, crisp güira, groovy bass, joyful Caribbean male vocal, 132 BPM',
    descriptionEs: 'Alegre y bailable con acordeón brillante, tambora y güira.',
    category: 'genero',
  },
  {
    id: 'style-salsa-romantica',
    labelEs: 'Salsa Romántica',
    styleEn:
      'Romantic Latin Salsa, rhythmic piano montuno, bright brass section, congas and timbales, expressive passionate male tenor vocal',
    descriptionEs: 'Salsa elegante con piano montuno, trompetas y voz apasionada.',
    category: 'genero',
  },
  {
    id: 'style-balada-pop',
    labelEs: 'Balada Romántica (Piano y Cuerdas)',
    styleEn:
      'Emotional Latin Pop Ballad, soft grand piano, acoustic guitar, sweeping strings, clear expressive tenor vocal, slow 74 BPM',
    descriptionEs: 'Balada emotiva ideal para letras profundas y pausadas.',
    category: 'genero',
  },
  {
    id: 'style-voz-cibao',
    labelEs: 'Voz Tenor Dominicano Galante',
    styleEn:
      'crystal-clear velvety Dominican tenor vocal, deliberate galante phrasing, bright Cibao resonance, controlled vibrato',
    descriptionEs: 'Describe exactamente el timbre vocal dominicano galante para combinar con cualquier género.',
    category: 'voz',
  },
  {
    id: 'style-tempo-lento',
    labelEs: 'Ritmo Lento / Cadencioso (85-100 BPM)',
    styleEn: 'slow romantic groove, 92 BPM, deliberate phrasing, clean breathing space',
    descriptionEs: 'Mantiene la canción pausada para que cada palabra se entienda clara.',
    category: 'ritmo',
  },
  {
    id: 'style-tempo-medio',
    labelEs: 'Ritmo Medio Bailable (120-128 BPM)',
    styleEn: 'mid-tempo danceable groove, 124 BPM, steady percussion',
    descriptionEs: 'Tempo clásico ideal para bachata bailable.',
    category: 'ritmo',
  },
  {
    id: 'style-produccion-limpia',
    labelEs: 'Mezcla Cristalina de Estudio',
    styleEn: 'studio master quality, crystal clear vocals, warm analog mix, wide stereo',
    descriptionEs: 'Mejora la claridad general y evita que la voz suene apagada.',
    category: 'ambiente',
  },
];

export const SUNO_GUIDE_SECTIONS = [
  {
    id: 'lang-rule',
    badge: 'Regla de Oro',
    title: '¿Suno habla español o inglés? ¿Qué conviene escribir?',
    summary:
      'Suno CANTA en español de maravilla (¡hasta con acento dominicano!), pero ENTIENDE MEJOR las órdenes técnicas en inglés.',
    points: [
      {
        label: 'La letra que se canta → En ESPAÑOL',
        detail:
          'Escribe tus versos y coros con total libertad en español, con tildes y signos de puntuación (comas y puntos ayudan a Suno a hacer pausas naturales).',
      },
      {
        label: 'Las órdenes entre corchetes [...] → Mejor en INGLÉS',
        detail:
          'Etiquetas como [Verse 1], [Pause], [Bachata Requinto Guitar] o [Crystal-clear, velvety Dominican tenor vocal...] funcionan mucho mejor en inglés porque Suno fue entrenado principalmente con etiquetas musicales en inglés. Si las pones en español, a veces Suno las ignora o ¡hasta las canta en voz alta!',
      },
      {
        label: 'El campo "Style of Music" → En INGLÉS',
        detail:
          'El estilo musical (género, instrumentos, tipo de voz, velocidad BPM) siempre da resultados más precisos en inglés. En dBdelAlma tú eliges en español y la app te arma el texto en inglés listo para copiar.',
      },
    ],
  },
  {
    id: 'anatomy',
    badge: 'Cómo piensa Suno',
    title: 'Los 3 signos secretos dentro de tu letra',
    summary: 'Suno interpreta los corchetes, paréntesis y saltos de línea de formas distintas:',
    points: [
      {
        label: '[Corchetes] = Instrucciones silenciosas (NO se cantan)',
        detail:
          'Todo lo que va entre [ ] le dice a Suno cómo cantar, qué instrumento tocar o cuándo hacer una pausa. Ejemplo: [Pause], [Bongo Solo], [Chorus].',
      },
      {
        label: '(Paréntesis) = Segundas voces / Coros (SÍ se cantan)',
        detail:
          'Lo que pongas entre ( ) suele cantarse como eco, coro de fondo o adorno. Ejemplo: "Te llevo en el alma (en el alma, mi amor)".',
      },
      {
        label: 'Líneas en blanco y comas = Respiración natural',
        detail:
          'Dejar una línea vacía entre [Verse 1] y [Chorus] ayuda a Suno a separar las secciones. Las comas y los puntos suspensivos (...) crean micro-pausas muy humanas.',
      },
    ],
  },
  {
    id: 'suno-fields',
    badge: 'Paso a Paso en Suno',
    title: 'Dónde pegar cada cosa en Suno (Modo Custom)',
    summary: 'Al abrir Suno, activa el botón "Custom" (Personalizado) y verás estos campos:',
    points: [
      {
        label: '1. Lyrics (Letra)',
        detail:
          'Pega aquí tu canción completa con sus [etiquetas] en inglés y tu letra en español. Usa nuestro botón "Copiar Letra para Suno".',
      },
      {
        label: '2. Style of Music (Estilo Musical)',
        detail:
          'Describe el género, instrumentos principales, tipo de voz y ambiente (en inglés, separado por comas). Usa nuestro botón "Copiar Estilo".',
      },
      {
        label: '3. Exclude Styles (Opcional — Qué evitar)',
        detail:
          'Si Suno mete cosas que no quieres (por ejemplo: autotune, rap, rock pesado), ponlo ahí en inglés: "autotune, heavy metal, fast rap".',
      },
      {
        label: '4. Title (Título)',
        detail: 'El nombre de tu canción en español, exactamente como lo pusiste aquí.',
      },
    ],
  },
  {
    id: 'pro-tips',
    badge: 'Consejos Prácticos',
    title: 'Trucos para que Suno obedezca tus pausas y tu estilo',
    summary: 'Pequeños hábitos que marcan una gran diferencia al generar canciones:',
    points: [
      {
        label: 'Pon las etiquetas de voz al inicio de cada sección',
        detail:
          'Tal como hace Gemini: primero [Verse 1] y justo debajo la indicación vocal, ej. [Velvety Dominican tenor vocal, clean pauses]. Así Suno recuerda el tono en cada bloque.',
      },
      {
        label: 'No pongas demasiados corchetes seguidos',
        detail:
          'Suno obedece mejor cuando hay 1 o 2 etiquetas claras por sección. Si pones 6 corchetes juntos, puede saltarse alguno.',
      },
      {
        label: 'Guarda tus etiquetas favoritas de Gemini',
        detail:
          'Cuando Gemini te dé una nota entre corchetes que suene increíble en Suno, guárdala en "Mis Etiquetas" con tu explicación en español para reutilizarla en futuras canciones.',
      },
    ],
  },
];
