// Estructura oficial del Instrumento Diagnóstico y de Evaluación Final MIISTEG 2026
// Basada íntegramente en MIISTEG_GoogleForms_Creador.gs + Pase de Lista inicial

const ASISTENCIA_SECTION = {
  id: 'sec-asistencia',
  title: 'REGISTRO DE ASISTENCIA. Pase de lista oficial',
  items: [
    {
      id: 'q-asistencia-nombre',
      label: 'Nombre completo (Asistencia)',
      type: 'SHORT',
      question: 'Nombre completo (escribe tu nombre y apellidos tal como aparecerán en el pase de lista / constancia)',
      options: [],
      required: true,
      logic: ''
    },
    {
      id: 'q-asistencia-confirmacion',
      label: 'Registro de asistencia',
      type: 'MULTIPLE',
      question: 'Confirma tu asistencia al 1.er Foro Estatal de Mujeres en la Ciencia y Tecnología – MIISTEG 2026:',
      options: [
        'Sí, confirmo mi asistencia presencial (Auditorio)',
        'Sí, confirmo mi asistencia virtual (Transmisión en vivo)'
      ],
      required: true,
      logic: ''
    }
  ]
};

const DEFAULT_ENCUESTA_CONFIG = {
  activa: true,
  asistenciaMigrated: true,
  titulo: 'Registro de asistencia y encuesta final del 1.er Foro Estatal de Mujeres en la Ciencia y Tecnología – MIISTEG',
  descripcion:
    'Registra tu nombre para el pase de lista oficial y responde la encuesta de evaluación del foro (aprox. 5–10 minutos). El nombre y confirmación de asistencia se utilizan para control de participación y constancias; tus respuestas de evaluación se analizan de forma estadística y confidencial.',
  mensajeConfirmacion:
    '¡Gracias por registrar tu asistencia y participar! Tus respuestas contribuirán a orientar las futuras acciones de formación, mentoría, investigación, innovación e inclusión de MIISTEG.',
  secciones: [
    ASISTENCIA_SECTION,
    {
      id: 'sec-0',
      title: 'SECCIÓN 0. Presentación y consentimiento informado',
      items: [
        {
          id: 'q-consentimiento',
          label: 'Consentimiento informado',
          type: 'MULTIPLE',
          question:
            '¿Aceptas participar voluntariamente en esta encuesta de evaluación y diagnóstico del 1.er Foro Estatal de Mujeres en la Ciencia y Tecnología?',
          options: ['Sí, acepto participar', 'No acepto participar'],
          required: true,
          logic: 'branch_consent'
        }
      ]
    },
    {
      id: 'sec-1',
      title: 'SECCIÓN 1. Perfil de las participantes',
      items: [
        {
          id: 'q-edad',
          label: 'Edad',
          type: 'SHORT',
          question: '¿Cuál es tu edad (en años)?',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-nivel-educativo',
          label: 'Nivel educativo',
          type: 'MULTIPLE',
          question: '¿Cuál es tu nivel educativo actual?',
          options: ['Secundaria', 'Bachillerato/Preparatoria', 'Técnico superior', 'Licenciatura', 'Posgrado', 'Otro'],
          required: true,
          logic: ''
        },
        {
          id: 'q-municipio',
          label: 'Municipio',
          type: 'SHORT',
          question: '¿En qué municipio de Guerrero resides?',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-localidad',
          label: 'Localidad',
          type: 'SHORT',
          question: '¿En qué localidad o comunidad resides?',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-institucion-sector',
          label: 'Institución/sector',
          type: 'MULTIPLE',
          question: '¿Con qué institución o sector te identificas principalmente?',
          options: [
            'Estudiante',
            'Docente',
            'Investigadora/profesionista',
            'Personal de institución pública',
            'Personal de institución privada',
            'Sociedad civil',
            'Otro'
          ],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-2',
      title: 'SECCIÓN 2. Evaluación del foro',
      items: [
        {
          id: 'q-satisfaccion',
          label: 'Satisfacción general',
          type: 'MULTIPLE',
          question: 'En general, ¿qué tan satisfecha estás con tu experiencia en el foro?',
          options: [
            'Muy insatisfecha',
            'Insatisfecha',
            'Ni satisfecha ni insatisfecha',
            'Satisfecha',
            'Muy satisfecha'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-organizacion',
          label: 'Organización',
          type: 'MULTIPLE',
          question: '¿Cómo evalúas la organización y logística del evento?',
          options: ['Muy deficiente', 'Deficiente', 'Regular', 'Buena', 'Excelente'],
          required: true,
          logic: ''
        },
        {
          id: 'q-contenidos',
          label: 'Contenidos',
          type: 'MULTIPLE',
          question: '¿Qué tan pertinentes fueron los contenidos y temas abordados?',
          options: ['Nada pertinentes', 'Poco pertinentes', 'Moderadamente pertinentes', 'Pertinentes', 'Muy pertinentes'],
          required: true,
          logic: ''
        },
        {
          id: 'q-ponentes',
          label: 'Ponentes',
          type: 'MULTIPLE',
          question: '¿Cómo evalúas la calidad y diversidad de las ponencias y experiencias compartidas?',
          options: ['Muy deficiente', 'Deficiente', 'Regular', 'Buena', 'Excelente'],
          required: true,
          logic: ''
        },
        {
          id: 'q-espacio',
          label: 'Espacio y accesibilidad',
          type: 'MULTIPLE',
          question: '¿Cómo evalúas el espacio, accesibilidad y condiciones para participar?',
          options: ['Muy deficiente', 'Deficiente', 'Regular', 'Buena', 'Excelente'],
          required: false,
          logic: ''
        },
        {
          id: 'q-recomendaria',
          label: 'Recomendaría',
          type: 'MULTIPLE',
          question: '¿Recomendarías participar en futuras actividades de MIISTEG?',
          options: ['Definitivamente no', 'Probablemente no', 'No estoy segura', 'Probablemente sí', 'Definitivamente sí'],
          required: true,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-3',
      title: 'SECCIÓN 3. Aprendizajes, inspiración y proyección',
      items: [
        {
          id: 'q-inspiracion',
          label: 'Inspiración',
          type: 'MULTIPLE',
          question: 'El foro me permitió conocer referentes de mujeres en ciencia, tecnología e innovación.',
          options: [
            'Totalmente en desacuerdo',
            'En desacuerdo',
            'Ni de acuerdo ni en desacuerdo',
            'De acuerdo',
            'Totalmente de acuerdo'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-motivacion-steam',
          label: 'Motivación STEAM',
          type: 'MULTIPLE',
          question: 'Después del foro, me siento más motivada a explorar o continuar actividades relacionadas con STEAM.',
          options: [
            'Totalmente en desacuerdo',
            'En desacuerdo',
            'Ni de acuerdo ni en desacuerdo',
            'De acuerdo',
            'Totalmente de acuerdo'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-reconocimiento-talento',
          label: 'Reconocimiento del talento',
          type: 'MULTIPLE',
          question: 'Considero que espacios como este contribuyen a visibilizar el talento y las aportaciones de las mujeres.',
          options: [
            'Totalmente en desacuerdo',
            'En desacuerdo',
            'Ni de acuerdo ni en desacuerdo',
            'De acuerdo',
            'Totalmente de acuerdo'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-oportunidades',
          label: 'Oportunidades',
          type: 'CHECKBOX',
          question: '¿Qué oportunidades te gustaría que se promovieran para mujeres jóvenes?',
          options: [
            'Talleres de ciencia y tecnología',
            'Becas y apoyos',
            'Mentoría',
            'Participación en proyectos de investigación',
            'Estancias o visitas científicas',
            'Concursos y ferias',
            'Orientación vocacional',
            'Redes de colaboración',
            'Liderazgo y emprendimiento',
            'Otra'
          ],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-4',
      title: 'SECCIÓN 4. Intereses y necesidades de formación',
      items: [
        {
          id: 'q-temas-formacion',
          label: 'Temas de formación',
          type: 'CHECKBOX',
          question: '¿En cuáles temas te gustaría recibir capacitación? Selecciona todos los que correspondan.',
          options: [
            'Ciencia y método de investigación',
            'Tecnología digital y programación',
            'Inteligencia artificial',
            'Robótica y automatización',
            'Ingeniería y diseño',
            'Matemáticas y análisis de datos',
            'Artes, creatividad y diseño',
            'Emprendimiento e innovación',
            'Comunicación científica',
            'Liderazgo y habilidades socioemocionales',
            'Perspectiva de género en ciencia',
            'Sustentabilidad y medio ambiente',
            'Otro'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-prioridad-formativa',
          label: 'Prioridad formativa',
          type: 'MULTIPLE',
          question: '¿Cuál de los temas anteriores sería tu prioridad principal?',
          options: [
            'Ciencia e investigación',
            'Programación y tecnología digital',
            'Inteligencia artificial',
            'Robótica y automatización',
            'Ingeniería y diseño',
            'Matemáticas y datos',
            'Artes y creatividad',
            'Emprendimiento e innovación',
            'Comunicación científica',
            'Liderazgo',
            'Género y ciencia',
            'Sustentabilidad',
            'Otro'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-modalidad',
          label: 'Modalidad',
          type: 'CHECKBOX',
          question: '¿En qué modalidades preferirías recibir formación?',
          options: [
            'Presencial',
            'Virtual en vivo',
            'Virtual autogestiva',
            'Híbrida',
            'Taller práctico',
            'Curso corto',
            'Club o comunidad de aprendizaje'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-disponibilidad',
          label: 'Disponibilidad',
          type: 'MULTIPLE',
          question: '¿Cuánto tiempo podrías dedicar mensualmente a actividades formativas?',
          options: ['1–2 horas', '3–5 horas', '6–10 horas', 'Más de 10 horas', 'Depende de la actividad'],
          required: false,
          logic: ''
        },
        {
          id: 'q-certificacion',
          label: 'Certificación',
          type: 'MULTIPLE',
          question: '¿Te interesaría recibir constancia, reconocimiento o certificación por las actividades?',
          options: ['Sí', 'No', 'Depende del tipo de actividad'],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-5',
      title: 'SECCIÓN 5. Acceso tecnológico y barreras',
      items: [
        {
          id: 'q-dispositivo',
          label: 'Dispositivo',
          type: 'CHECKBOX',
          question: '¿Con qué dispositivos cuentas para participar en actividades digitales?',
          options: [
            'Teléfono inteligente',
            'Laptop',
            'Computadora de escritorio',
            'Tablet',
            'No cuento con dispositivo propio',
            'Puedo utilizar equipo compartido'
          ],
          required: false,
          logic: ''
        },
        {
          id: 'q-conectividad',
          label: 'Conectividad',
          type: 'MULTIPLE',
          question: '¿Cómo describirías tu acceso a internet?',
          options: [
            'Estable y suficiente',
            'Disponible, pero limitado o inestable',
            'Acceso ocasional',
            'No cuento con acceso regular'
          ],
          required: false,
          logic: ''
        },
        {
          id: 'q-barreras',
          label: 'Barreras',
          type: 'CHECKBOX',
          question: '¿Qué dificultades podrían limitar tu participación en futuras actividades?',
          options: [
            'Falta de internet',
            'Falta de dispositivo o equipo',
            'Costos económicos',
            'Transporte o distancia',
            'Horarios',
            'Responsabilidades familiares o de cuidado',
            'Falta de información',
            'Falta de apoyo institucional',
            'Inseguridad o movilidad',
            'Discriminación o estereotipos',
            'No identifico barreras',
            'Otra'
          ],
          required: false,
          logic: ''
        },
        {
          id: 'q-apoyos',
          label: 'Apoyos',
          type: 'CHECKBOX',
          question: '¿Qué apoyos facilitarían tu participación?',
          options: [
            'Becas o apoyo económico',
            'Transporte',
            'Préstamo de equipo',
            'Acceso a internet',
            'Horarios flexibles',
            'Actividades cercanas a mi comunidad',
            'Modalidad virtual',
            'Acompañamiento/mentorías',
            'Apoyo institucional',
            'Otro'
          ],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-6',
      title: 'SECCIÓN 6. Investigación, innovación y mentoría',
      items: [
        {
          id: 'q-proyectos',
          label: 'Proyectos',
          type: 'MULTIPLE',
          question: '¿Te interesaría participar en proyectos escolares, científicos, tecnológicos o comunitarios?',
          options: ['Sí', 'Tal vez', 'No por el momento'],
          required: true,
          logic: ''
        },
        {
          id: 'q-mentoria',
          label: 'Mentoría',
          type: 'MULTIPLE',
          question: '¿Te gustaría recibir acompañamiento o mentoría de una mujer científica, investigadora, tecnóloga o profesionista?',
          options: ['Sí', 'Tal vez', 'No por el momento'],
          required: true,
          logic: ''
        },
        {
          id: 'q-areas-mentoria',
          label: 'Áreas de mentoría',
          type: 'CHECKBOX',
          question: '¿En qué áreas te gustaría recibir mentoría?',
          options: [
            'Orientación académica',
            'Orientación vocacional',
            'Investigación',
            'Tecnología e innovación',
            'Desarrollo de proyectos',
            'Emprendimiento',
            'Liderazgo',
            'Preparación para becas y oportunidades',
            'Desarrollo profesional',
            'Otra'
          ],
          required: false,
          logic: ''
        },
        {
          id: 'q-red',
          label: 'Red',
          type: 'MULTIPLE',
          question: '¿Te interesaría integrarte a una red de mujeres jóvenes vinculada con MIISTEG?',
          options: ['Sí', 'Tal vez', 'No por el momento'],
          required: true,
          logic: ''
        },
        {
          id: 'q-participacion',
          label: 'Participación',
          type: 'CHECKBOX',
          question: '¿Cómo te gustaría participar en futuras actividades de MIISTEG?',
          options: [
            'Asistir a talleres',
            'Participar en proyectos',
            'Ser voluntaria',
            'Compartir experiencias',
            'Ser ponente',
            'Colaborar en divulgación',
            'Participar en una comunidad digital',
            'Apoyar organización de actividades',
            'Otra'
          ],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-7',
      title: 'SECCIÓN 7. Expectativas, evaluación y propuestas',
      items: [
        {
          id: 'q-resultado-esperado',
          label: 'Resultado esperado',
          type: 'CHECKBOX',
          question: '¿Qué te gustaría lograr a partir de tu participación en el foro y en futuras actividades?',
          options: [
            'Aprender nuevas habilidades',
            'Conocer mujeres referentes',
            'Definir metas académicas o profesionales',
            'Participar en investigación',
            'Desarrollar un proyecto',
            'Conseguir mentoría',
            'Acceder a becas u oportunidades',
            'Fortalecer confianza y liderazgo',
            'Crear redes',
            'Contribuir a mi comunidad',
            'Otro'
          ],
          required: false,
          logic: ''
        },
        {
          id: 'q-prioridad-miisteg',
          label: 'Prioridad MIISTEG',
          type: 'MULTIPLE',
          question: '¿Qué acción consideras más importante que MIISTEG impulse primero?',
          options: [
            'Cursos y talleres',
            'Mentoría',
            'Proyectos de investigación',
            'Clubes STEAM',
            'Becas y oportunidades',
            'Red estatal de jóvenes',
            'Eventos y encuentros',
            'Apoyos de conectividad/equipo',
            'Divulgación científica',
            'Liderazgo y emprendimiento',
            'Otra'
          ],
          required: true,
          logic: ''
        },
        {
          id: 'q-mejora',
          label: 'Mejora',
          type: 'PARAGRAPH',
          question: '¿Qué mejorarías del foro o de futuras actividades?',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-mensaje-experiencia',
          label: 'Mensaje/experiencia',
          type: 'PARAGRAPH',
          question: '¿Qué experiencia, idea o mensaje te gustaría compartir sobre tu participación?',
          options: [],
          required: false,
          logic: ''
        }
      ]
    },
    {
      id: 'sec-8',
      title: 'SECCIÓN 8. Seguimiento y vinculación',
      items: [
        {
          id: 'q-seguimiento',
          label: 'Seguimiento',
          type: 'MULTIPLE',
          question: '¿Te gustaría recibir información sobre próximas actividades, oportunidades o convocatorias de MIISTEG?',
          options: ['Sí, me gustaría', 'No por el momento'],
          required: true,
          logic: 'branch_contact'
        }
      ]
    },
    {
      id: 'sec-9',
      title: 'SECCIÓN 9. Contacto voluntario',
      items: [
        {
          id: 'q-contacto-nombre',
          label: 'Nombre',
          type: 'SHORT',
          question: 'Nombre (opcional)',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-contacto-correo',
          label: 'Correo',
          type: 'SHORT',
          question: 'Correo electrónico (opcional)',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-contacto-whatsapp',
          label: 'WhatsApp',
          type: 'SHORT',
          question: 'Teléfono/WhatsApp (opcional)',
          options: [],
          required: false,
          logic: ''
        },
        {
          id: 'q-interes-contacto',
          label: 'Interés de contacto',
          type: 'CHECKBOX',
          question: '¿Qué tipo de información deseas recibir?',
          options: [
            'Actividades formativas',
            'Mentoría',
            'Proyectos de investigación',
            'Convocatorias y becas',
            'Eventos',
            'Comunidad MIISTEG',
            'Otro'
          ],
          required: false,
          logic: ''
        }
      ]
    }
  ]
};

module.exports = { DEFAULT_ENCUESTA_CONFIG, ASISTENCIA_SECTION };
