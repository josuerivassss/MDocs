export const TEMPLATES = {
  TUTORIAL: [
    '# Bienvenido a MDocs',
    '',
    'Este documento es una guía rápida. Edítalo o bórralo para escribir el tuyo.',
    '',
    '[TOC Contenido, páginas, relleno=puntos]',
    '',
    '## Texto con formato',
    '',
    'Puedes escribir en **negrita**, en *cursiva*, ++subrayado++ y ~~tachado~~.',
    'Los saltos de línea se respetan tal como los escribes.',
    '',
    '## Listas',
    '',
    '1. Escribe un elemento y pulsa Enter: la numeración continúa sola.',
    '2. Para terminar la lista, pulsa Enter en un elemento vacío.',
    '',
    '- Las viñetas funcionan igual.',
    '',
    '## Tabla normal',
    '',
    '| Requisito | Prioridad |',
    '|---|---|',
    '| RF-001 Iniciar sesión | Alta |',
    '| RF-002 Exportar a Word | Media |',
    '',
    '## Tabla con filas distintas',
    '',
    'Si una fila tiene menos celdas que el encabezado, ocupa todo el ancho:',
    '',
    '| Módulo | Estado | Responsable |',
    '| --- | --- | --- |',
    '| Autenticación | Listo | Ana |',
    '| Esta fila ocupa todo el ancho |',
    '| Reportes | En curso | Luis |'
  ].join('\n'),
  DRN: `# Documento de Requisitos de Negocio (DRN)

## 1. Visión del negocio
Describa el problema u oportunidad que motiva el proyecto.

## 2. Objetivos de negocio
- Objetivo 1
- Objetivo 2

## 3. Alcance
| Dentro del alcance | Fuera del alcance |
|---|---|
| | |

## 4. Interesados
| Rol | Responsabilidad | Necesidad |
|---|---|---|
| | | |

## 5. Requisitos de negocio
| ID | Requisito | Prioridad |
|---|---|---|
| RN-001 | | Alta |

## 6. Restricciones y supuestos
- Restricción 1
- Supuesto 1

## 7. Criterios de éxito
1. Indicador 1
2. Indicador 2
`,
  DRU: `# Documento de Requisitos de Usuario (DRU)

## 1. Introducción
Propósito del documento y público objetivo.

## 2. Perfiles de usuario
| Perfil | Descripción | Nivel técnico |
|---|---|---|
| | | |

## 3. Historias de usuario
| ID | Como... | Quiero... | Para... | Prioridad |
|---|---|---|---|---|
| RU-001 | | | | Alta |

## 4. Escenarios de uso
1. Escenario 1
2. Escenario 2

## 5. Restricciones del usuario
- Accesibilidad
- Idiomas

## 6. Criterios de aceptación
- [ ] Criterio 1
- [ ] Criterio 2
`,
  DRS: `# Especificación de Requisitos de Software (IEEE 830)

## 1. Introducción
### 1.1 Propósito
### 1.2 Alcance
### 1.3 Definiciones, acrónimos y abreviaturas
### 1.4 Referencias
### 1.5 Visión general

## 2. Descripción general
### 2.1 Perspectiva del producto
### 2.2 Funciones del producto
### 2.3 Características de los usuarios
### 2.4 Restricciones
### 2.5 Suposiciones y dependencias

## 3. Requisitos específicos
### 3.1 Requisitos funcionales
| ID | Descripción | Prioridad |
|---|---|---|
| RF-001 | | Alta |

### 3.2 Requisitos de interfaz externa
### 3.3 Requisitos de rendimiento
### 3.4 Restricciones de diseño
### 3.5 Atributos del sistema
- Fiabilidad
- Disponibilidad
- Seguridad
- Mantenibilidad

## 4. Apéndices
\`\`\`
Matriz de trazabilidad
\`\`\`
`
}
