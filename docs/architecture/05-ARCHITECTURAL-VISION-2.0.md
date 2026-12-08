# CPIS — Architectural Vision 2.0

Approved: 2026-12-08. Baseline: `ebeaa71`. This is the approved target architecture, not a claim of implementation. Phase 00 subsequently inspected the backend; see 04-ARCHITECTURE-BASELINE-AUDIT.md. The existing TypeScript backend is retained. No paid execution or schema change is authorized by this document.


## CPIS Architectural Vision 2.0

Documento maestro | Cempai Project Intelligence System | Arquitectura aprobada

Propósito: acelerar el desarrollo y la administración de Cempai.ai mediante inteligencia con continuidad, propósito y gobernanza. Los diez bloques están aprobados; la implementación no ha sido auditada. Este documento consolida los documentos de bloque sin autorizar cambios de código, contratos, dependencias ni gastos.

## 01 Identity and Purpose

CPIS  /  ARCHITECTURAL VISION 2.0

08 diciembre 2026  |  Definición estratégica

### Identidad y misión

CPIS (Cempai Project Intelligence System) es una infraestructura de inteligencia artificial independiente del dominio, orientada a objetivos, diseñada para proporcionar memoria persistente, continuidad operativa, conocimiento contextual, gobernanza y autonomía controlada a agentes inteligentes, independientemente de su especialización, proveedor de IA o entorno tecnológico.

### Propósito y alcance

Su propósito principal es apoyar el desarrollo y la administración de Cempai.ai, incluyendo ingeniería, marketing, finanzas, redes sociales y otras operaciones. Su arquitectura permitirá reutilizarlo en otros proyectos y lenguajes. La comercialización no es un objetivo del proyecto; una eventual reutilización podrá realizarse mediante una copia independiente del repositorio.

### Separación conceptual de responsabilidades

CPIS: ecosistema completo.
CPIS Engine: núcleo de memoria, objetivos, gobernanza y contexto.
CPIS Agents: agentes con identidad, responsabilidades y capacidades específicas.
CPIS Integrations: adaptadores de modelos, repositorios y herramientas.
CPIS Control Center: administración, supervisión y autorización humana.

### Límites

CPIS no es un LLM, un simple historial de conversaciones, un chatbot convencional, un asistente exclusivamente de programación ni un ejecutor sin restricciones. No depende conceptualmente de Gemini ni concede autonomía ilimitada.

### Continuidad y control de cambios

Se conserva el trabajo existente de persistencia, aprobaciones, auditoría y MongoDB, así como el plan de integración gradual con repositorios y Gemini. Esta definición no autoriza cambios de código, contratos o dependencias. La compatibilidad deberá verificarse mediante una auditoría posterior. Los postulados se mantienen en un documento independiente.

## 02 Architectural Principles

Architectural Vision 2.0  |  Bloque 02  |  Aprobado · 8 diciembre 2026

Cempai Project Intelligence System. Cempai.ai es la prioridad operativa; la extensibilidad a otros proyectos no justifica complejidad, costos ni retrasos innecesarios.

### Independencia tecnológica

P01 — Domain Agnostic
El motor no contiene lógica específica de un dominio; la especialización pertenece a los agentes y sus integraciones.

P02 — LLM Agnostic
Los proveedores se integran mediante contratos comunes. Gemini será el proveedor inicial, sin dependencia estructural.

P03 — Language & Platform Agnostic
CPIS podrá administrar proyectos en distintos lenguajes y plataformas, incluso fuera del desarrollo de software.

### Inteligencia y continuidad

P04 — Persistent State
Persistir objetivos, decisiones, tareas, restricciones y estado operativo entre sesiones, reinicios y cambios de proveedor. MongoDB será la persistencia inicial.

P05 — Goal-Oriented Architecture
Toda actividad operativa se vincula a un objetivo autorizado: objetivo, tarea, acción, resultado, evaluación y memoria.

P06 — Context Efficiency
Recuperar únicamente contexto relevante según vigencia, permisos, prioridad y presupuesto de tokens.

### Gobernanza y seguridad

P07 — Governance First
Toda acción queda subordinada a políticas y autorizaciones. El LLM propone; CPIS verifica si la acción está permitida.

P08 — Traceability & Accountability
Registrar operaciones relevantes, solicitante, agente, objetivo, autorización, ejecución y resultado mediante el Governance Audit Trail.

P09 — Agent Isolation & Controlled Sharing
Separar identidad, memoria, permisos y responsabilidades de cada agente; compartir conocimiento solo mediante mecanismos autorizados.

### Eficiencia y evolución

P10 — Deterministic First, AI When Necessary
Preferir código convencional cuando sea confiable: permisos, consultas, cálculos y presupuestos. Reservar el LLM para tareas que requieren interpretación o razonamiento.

P11 — Cost Awareness
Contemplar presupuestos por agente, objetivo, tarea, proveedor y periodo, con límites y mecanismos de detención.

P12 — Modular & Incremental Evolution
Separar responsabilidades y evolucionar incrementalmente. Diseñar para la expansión e implementar únicamente lo necesario.

### Decisión aprobada — Opción B

CPIS será un motor híbrido de inteligencia artificial y operaciones deterministas. La memoria, los objetivos, la gobernanza y las tareas deterministas podrán funcionar sin un LLM conectado. La automatización empresarial integral (opción C) queda fuera del alcance actual y podrá evaluarse si necesidades reales lo justifican.

Alcance: aprobación conceptual; no autoriza cambios de código, dependencias, contratos ni estructuras existentes. La implementación seguirá el Modo de Control de Cambios.

## 03 Engine Architecture

ARCHITECTURAL VISION 2.0  /  BLOQUE 03  /  APROBADO
8 de diciembre de 2026

### 3.1. Propósito y arquitectura

CPIS Engine administra el estado persistente, los objetivos, el contexto, la gobernanza, los recursos y la ejecución controlada de operaciones deterministas y asistidas por IA. Es independiente del dominio y del proveedor de IA. Cempai.ai es su prioridad operativa.

### 3.2. Componentes funcionales

Orchestrator — Coordina el ciclo operativo.

Governance Manager — Valida políticas, permisos y autorizaciones.

Agent Manager — Administra identidades, capacidades y responsabilidades.

Memory Manager — Administra la memoria persistente.

Goal Manager — Administra objetivos y evalúa su progreso.

Task Manager — Administra tareas, prioridades y dependencias.

Context Manager — Selecciona información relevante y autorizada.

Resource Manager — Administra presupuestos, tokens y consumo de APIs.

Audit Manager — Registra operaciones y decisiones relevantes.

### 3.3. Límites de autoridad

La autoridad humana define objetivos, políticas y autorizaciones. El Engine aplica las políticas; los agentes operan dentro de sus capacidades autorizadas; el LLM aporta razonamiento y propuestas; las integraciones ejecutan operaciones específicas. El LLM no puede concederse permisos, ampliar presupuestos ni sustituir aprobaciones humanas.

### 3.4. Ciclo operativo estándar

Receive Request — Recibir instrucción o tarea.

Identify Agent & Objective — Identificar agente y objetivo autorizado.

Validate Governance — Verificar permisos, alcance y restricciones.

Retrieve Context — Recuperar memoria relevante y autorizada.

Select Execution Mode — Elegir modo y validar presupuesto antes de llamar al LLM.

Authorize & Execute — Validar la acción concreta y obtener aprobación cuando corresponda.

Validate Result — Comprobar criterios de aceptación.

Update State & Memory — Actualizar estado y conocimiento validado.

Complete Audit Record — Consolidar trazabilidad de todo el ciclo.

Las operaciones no autorizadas, sin presupuesto o sin información suficiente se detienen o quedan pendientes. Se registran también los rechazos y fallos.

### 3.5. Modos de ejecución

Deterministic — Código convencional, sin LLM.

AI-Assisted — LLM para análisis, interpretación o propuestas, sujeto a presupuesto.

Hybrid — Combina código determinista y razonamiento de IA únicamente cuando aporta valor.

### 3.6. Modular Monolith

Una aplicación desplegable, con módulos delimitados y contratos internos. Se mantiene Node.js, Express y MongoDB como entorno inicial. Las integraciones con Git, archivos, LLM y servicios externos se realizan mediante adaptadores. No se introducen microservicios sin necesidad demostrada.

### 3.7. Alcance y control de cambios

Alcance inicial propuesto: memoria, gobernanza, auditoría, objetivos y tareas básicas, ejecución determinista, repositorio local, Gemini y control de costos. Evolución futura: contexto avanzado, múltiples agentes, proveedores y proyectos, colaboración y Control Center gráfico. La secuencia se ratificará en el roadmap. No se aprueban renombramientos ni reorganizaciones de código por este documento; se requiere auditoría previa de la implementación existente.

## 04 Memory Architecture

Versión 2.0 | Aprobado por Leon | 8 de diciembre de 2026

### 1. Propósito y alcance

CPIS Memory proporciona persistencia, clasificación, recuperación, validación y evolución del conocimiento organizacional y operativo, independientemente de las sesiones y del proveedor de IA. Cempai.ai es la prioridad. La memoria no equivale al historial completo de conversaciones.

### 2. Ámbitos de memoria

L1 — Organization Memory: identidad, misión, políticas y objetivos corporativos.

L2 — Department Memory: conocimiento y procedimientos departamentales.

L3 — Project Memory: decisiones, objetivos y conocimiento de cada proyecto.

L4 — Agent Memory: identidad, experiencia y responsabilidades individuales.

L5 — Session Memory: contexto temporal de la operación.

Los ámbitos no constituyen una jerarquía rígida de permisos. Los proyectos pueden involucrar varios departamentos y agentes, con acceso autorizado y sin duplicación innecesaria.

### 3. Tipos funcionales

M01 — Identity: identidad, funciones y responsabilidades.

M02 — Objective: objetivos y criterios de éxito.

M03 — Task: tareas, dependencias y estado operativo.

M04 — Knowledge: conocimiento especializado.

M05 — Decision: decisiones, justificaciones y aprobaciones.

M06 — Procedural: procedimientos y metodologías.

M07 — Error: errores, causas y soluciones verificadas.

M08 — Governance: políticas, restricciones y permisos.

M09 — Performance: resultados, métricas y experiencia.

M10 — Episodic: eventos y experiencias relevantes.

Clasificación lógica, no diez colecciones obligatorias. Los módulos de objetivos, tareas y gobernanza conservan sus fuentes de verdad; Memory Manager utiliza referencias.

### 4. Ciclo de vida y estados

Capture → Classify → Validate → Persist → Retrieve → Review & Update. La validación distingue observaciones, propuestas, hechos verificados y decisiones autorizadas.

pending: pendiente de validación; active: vigente y utilizable.

superseded: sustituida; archived: referencia histórica.

rejected: evaluada y rechazada; expired: vigencia terminada.

### 5. Versionado, autoridad y conflictos

Cada registro debe identificar procedencia, alcance, autoridad, vigencia y versión. Las versiones sustituidas se conservan como historial, pero no gobiernan operaciones actuales. Las políticas y decisiones humanas aprobadas son vinculantes dentro de su alcance; las pruebas verificables aportan evidencia; la documentación se evalúa según procedencia. Las observaciones y propuestas de IA requieren evaluación.

Ante contradicciones, evaluar autoridad, alcance, vigencia y procedencia. Si dos decisiones incompatibles tienen igual autoridad y no existe sustitución explícita, registrar el conflicto y solicitar resolución autorizada. El LLM no puede modificar políticas ni resolver arbitrariamente estos conflictos.

### 6. Memory Record — contrato conceptual

Campos ilustrativos: id, type, scope (organizationId, departmentId, projectId, agentId), title, content, status, version, source (type, referenceId), authority, tags, supersedes, createdAt y updatedAt. No constituye un esquema Mongoose aprobado ni modifica contratos existentes.

### 7. Recuperación eficiente

Nivel 1 — Deterministic Retrieval: MongoDB, identificadores, filtros, índices, etiquetas, permisos y referencias; sin tokens del LLM.

Nivel 2 — Semantic Retrieval: embeddings y búsqueda vectorial; posibles costos de infraestructura y embeddings.

Nivel 3 — AI-Assisted Retrieval: interpretación, relaciones o síntesis mediante LLM, sujeto a presupuesto.

Utilizar el mecanismo más sencillo que satisfaga correctamente la necesidad, respetando permisos y vigencia.

### 8. Context Budget

Context Manager selecciona información relevante y autorizada; Memory Manager conserva el conocimiento. El presupuesto por operación considera instrucciones obligatorias, identidad, memoria relevante, tarea, sesión, tokens de salida y costo total. Las políticas obligatorias no se eliminan para ahorrar tokens: ajustar o detener la operación. No se aprueban límites numéricos definitivos en este bloque.

### 9. Memoria temporal y persistente

Short-Term Memory conserva contexto de sesión y resultados intermedios, con persistencia según necesidad. Long-Term Memory conserva conocimiento validado, decisiones y experiencia relevante. Al finalizar una sesión se evalúa qué merece persistir. No almacenar automáticamente todos los mensajes como conocimiento permanente. La auditoría tiene una finalidad y política de conservación distintas.

### 10. Estrategia de implementación aprobada

Opción B — Hybrid Memory como arquitectura objetivo; opción A — Structured Memory como implementación inicial. Comenzar con MongoDB, consultas deterministas, índices y referencias. Incorporar embeddings y búsqueda vectorial únicamente cuando exista evidencia de que la recuperación estructurada resulta insuficiente. Advanced Cognitive Memory (opción C) queda fuera del alcance aprobado.

### 11. Registro de aprobación

Cinco niveles de memoria.

Diez tipos funcionales.

Ciclo de vida y seis estados.

Versionado, autoridad y resolución de conflictos.

Tres niveles de recuperación.

Concepto de Context Budget.

Separación de memoria temporal y persistente.

Opción B como objetivo, comenzando con A.

Los ocho puntos fueron aprobados por Leon el 8 de diciembre de 2026. Esta aprobación establece la arquitectura conceptual; no autoriza por sí misma cambios de código, esquemas, contratos o dependencias. La compatibilidad con la implementación existente queda pendiente de auditoría.

Principio rector: conservar el conocimiento correcto, recuperar lo necesario y respetar la autoridad de las decisiones.

## 05 Agent Architecture

Versión 2.0 | Aprobado por Leon | 8 de diciembre de 2026

### 5.1 Identidad y propósito

Un CPIS Agent es una entidad operativa persistente, especializada y orientada a objetivos, administrada por CPIS Engine. Su identidad, memoria y autoridad son independientes de la sesión y del proveedor de IA.

### 5.2 Componentes conceptuales

A01 Agent Identity — Identidad única y persistente

A02 Agent Profile — Especialización, conocimiento y comportamiento

A03 Agent Scope — Ámbito de responsabilidades

A04 Agent Memory — Memoria individual y compartida autorizada

A05 Agent Objectives — Objetivos asignados y autorizados

A06 Agent Capabilities — Operaciones técnicamente disponibles

A07 Agent Permissions — Operaciones autorizadas

A08 Agent Resources — Presupuesto, herramientas y recursos

A09 Agent Autonomy — Nivel de independencia operativa

A10 Agent State — Estado y disponibilidad

### 5.3 Plantillas e instancias

Agent Template define una especialización reutilizable y versionada. Agent Instance conserva identidad, memoria, objetivos y permisos propios. Actualizar una plantilla no modifica silenciosamente las responsabilidades ni permisos de instancias existentes.

### 5.4 Especialización

Configuration-Driven Agents: un runtime común permite especializar agentes mediante configuración, instrucciones, conocimiento y capacidades registradas. Nuevas herramientas pueden requerir código de integración, no cambios estructurales en el motor.

### Autoridad y ciclo operativo

### 5.5 Capabilities vs. Permissions

La capacidad técnica no equivale a autorización. Governance Manager valida permisos, objetivo, alcance y políticas antes de ejecutar. Ningún agente puede concederse permisos, modificar restricciones o ampliar su presupuesto.

### 5.6 Niveles de autonomía

L0 — Observer: Consulta y reporta sin modificar recursos.

L1 — Advisor: Analiza y propone sin ejecutar cambios.

L2 — Approval-Based Executor: Ejecuta acciones permitidas con la aprobación requerida.

L3 — Bounded Autonomous Agent: Opera dentro de límites previamente autorizados.

L4 — Delegated Autonomous Agent: Planifica y ejecuta objetivos delegados dentro de políticas y presupuestos.

Nivel inicial: L2 para Cempai Developer Agent. Lectura, análisis y pruebas autorizadas pueden ser automáticos; modificaciones, dependencias, contratos, commits y push se sujetan a las políticas correspondientes. Las reglas concretas se definirán en el Bloque 07.

### 5.7 Agent Lifecycle

Create → Configure → Validate → Activate → Operate → Review → Suspend or Retire. Estados: draft, active, paused, suspended, retired. El estado del agente es independiente del estado de sus tareas. Suspender o retirar no elimina memoria ni auditoría.

### 5.8 Controlled Learning

Ejecutar, evaluar, extraer aprendizaje, validar y persistir. Las hipótesis no se convierten automáticamente en hechos. Las soluciones verificadas pueden reutilizarse; el aprendizaje no altera políticas, permisos, objetivos ni instrucciones fundamentales.

### 5.9 Provider Independence

Gemini será el proveedor inicial mediante una interfaz común. Cambiar de proveedor conserva identidad, memoria y objetivos, pero exige evaluar compatibilidad y desempeño.

### Implementación y evaluación

### 5.10 Agent Record conceptual

El registro debe identificar al agente, plantilla y versión, organización, departamento, especialización, proyectos autorizados, perfiles de memoria, capacidades, permisos, gobernanza, recursos y proveedor; además de autonomía, modo de ejecución, estado y versión. Las políticas se referencian desde sus fuentes de verdad. No constituye un esquema Mongoose aprobado.

### 5.11 Agent Performance

Seis categorías: Effectiveness (objetivos), Efficiency (tiempo y recursos), Quality (resultados), Cost (costo por tarea y objetivo), Compliance (gobernanza) y Reliability (consistencia, errores y retrabajo). Inicialmente se registrarán métricas verificables, sin exigir un dashboard.

### 5.12 Estrategia aprobada

Opción B — Configuration-Driven Agents. Se descartan como estrategia inicial los agentes hardcoded y la creación dinámica mediante Agent Factory. La prioridad es Cempai.ai, no la comercialización de CPIS.

### 5.13 Alcance inicial

Identidad persistente, configuración, primer Developer Agent, memoria individual, permisos y capacidades, autonomía L2 y registro de costos. Se mantiene el Modular Monolith aprobado en el Bloque 03.

### Evolución futura

Plantillas avanzadas, agentes departamentales, autonomía L3/L4, selección dinámica de modelos y evaluación avanzada se incorporarán cuando exista necesidad demostrada. Agent Factory queda como posibilidad no comprometida.

### 5.14 Control de cambios

Los diez puntos del Bloque 05 quedan aprobados. Este documento define arquitectura lógica; no autoriza renombrar campos, crear colecciones ni modificar código o contratos. La compatibilidad con el repositorio existente queda pendiente de auditoría y planificación de migración.

Principio rector: un agente debe poder evolucionar en conocimiento y experiencia sin adquirir automáticamente mayor autoridad.

## 06 Goal and Task Management

BLOQUE 06  |  Versión 2.0  |  Aprobado: 8 de diciembre de 2026

### 01. Propósito y jerarquía

Goal Manager administra resultados, criterios de éxito y progreso; Task Manager administra trabajo, asignaciones y dependencias. Ambos cooperan con gobernanza, memoria, recursos y orquestación. Jerarquía lógica: Strategic Goal → Operational Goal → Milestone → Task → Action. No todos los niveles son obligatorios; toda tarea operativa se vincula a un objetivo autorizado.

### 02. Componentes del objetivo

G01 Identity; G02 Description; G03 Purpose; G04 Scope; G05 Ownership; G06 Priority; G07 Success Criteria; G08 Constraints; G09 Dependencies; G10 Resources; G11 Progress; G12 Lifecycle State. Los criterios deben ser verificables y el alcance explícito.

### 03. Ciclo de vida del objetivo

Define → Validate → Approve → Plan → Execute → Monitor → Verify → Close. Estados: draft, pending_approval, approved, active, blocked, paused, completed, failed, cancelled. Los cambios materiales requieren nueva validación de gobernanza; el cierre exige evidencia de éxito.

### 04. Componentes de la tarea

T01 Identity; T02 Goal Reference; T03 Description; T04 Scope; T05 Assignee; T06 Priority; T07 Dependencies; T08 Acceptance Criteria; T09 Execution Mode; T10 Resource Budget; T11 Result & Evidence; T12 Lifecycle State. Modos: Deterministic, AI-Assisted y Hybrid.

### 05. Ciclo de vida de la tarea

Registro → comprobación de dependencias y gobernanza → ejecución autorizada → verificación → aceptación, retrabajo o fallo. Estados: pending, ready, awaiting_approval, in_progress, blocked, paused, verification, rework, completed, failed, cancelled. Las transiciones se validan mediante código; el retrabajo requiere reevaluar alcance, presupuesto y permisos.

### 06. Dependencias

Modelo lógico Directed Acyclic Graph (DAG). Detectar ciclos y bloqueos; habilitar tareas cuando sus dependencias estén satisfechas. Inicialmente se utilizarán referencias en MongoDB y algoritmos convencionales, sin base de datos de grafos.

### 07. Prioridades

P0 Critical: seguridad, integridad o interrupción crítica; P1 High: bloqueo importante; P2 Normal: trabajo planificado; P3 Low: mejora no urgente; P4 Backlog: posibilidades futuras. La prioridad no sustituye permisos, dependencias ni disponibilidad de recursos.

### 08. Progreso verificable

Inicialmente, proporción de tareas verificadas; posteriormente, ponderaciones aprobadas durante la planificación. Los cambios de ponderación se registran. El 100 % de tareas no sustituye la comprobación de criterios de éxito del objetivo.

### 09. Planificación bajo gobernanza

El humano define objetivos; el agente puede proponer un plan. La propuesta no autoriza su ejecución. Governance Manager valida alcance y aprobaciones; cualquier ampliación material exige una propuesta de cambio conforme al Modo de Control de Cambios.

### 10. Límites y prevención de ciclos

Límites conceptuales: maxAttempts, maxExecutionTime, maxLLMCalls, maxTokens, maxCost, maxSubtasks y maxPlanningDepth. Detener o bloquear al alcanzar límites; conservar evidencia y consumo. Evitar duplicados, reintentos con efectos externos ya producidos y ciclos sin progreso. Valores concretos pendientes del Bloque 09.

### 11. Checkpoint & Resume

Conservar objetivo y tarea activos, última acción, resultados de verificación, acción pendiente, rama y commit de referencia, aprobaciones pendientes, consumo y siguiente paso. Al reanudar, comprobar estado real del repositorio, vigencia de permisos y coherencia del checkpoint antes de ejecutar. No continuar con información obsoleta.

### 12. Estrategia aprobada

Opción B — Governance-Controlled Planning, comenzando con planificación manual equivalente a A. Primero objetivos, tareas, criterios, estados, dependencias, prioridades, checkpoints, límites y resultados sin LLM. Después: planificación con Gemini, ponderación avanzada, ejecución paralela y replanificación asistida. Optimización autónoma queda como posibilidad futura.

### Principios operativos

Ninguna acción sin propósito autorizado.

Ningún objetivo completado sin evidencia verificable.

Ninguna ejecución indefinida sin límites de recursos.

Control de cambios: los nombres, estados y componentes son definiciones conceptuales, no contratos de Mongoose ni autorización para reorganizar el repositorio. El orden de implementación y la compatibilidad se revisarán en el Bloque 10.

## 07 Governance and Security

Versión 2.0 | Aprobado por Leon | 8 de diciembre de 2026

### 1. Propósito y arquitectura

Governance Manager administra y evalúa políticas, permisos, restricciones y autorizaciones. Los mecanismos de ejecución hacen cumplir sus decisiones tanto en operaciones deterministas como asistidas por IA. Evalúa identidad, políticas, permisos, alcance, riesgo, aprobación y recursos; registra decisiones y resultados en Governance Audit Trail.

### 2. Diez principios de seguridad

S01 Human Authority — control administrativo humano.

S02 Default Deny — rechazar operaciones sin autorización válida.

S03 Least Privilege — conceder únicamente permisos necesarios.

S04 Separation of Duties — separar propuesta, autorización y ejecución.

S05 Scope Enforcement — impedir operaciones fuera de alcance.

S06 Defense in Depth — aplicar múltiples controles.

S07 Fail Closed — no ejecutar si no puede validarse la autorización.

S08 No Self-Escalation — impedir ampliación de privilegios propia.

S09 Accountability — operaciones atribuibles y auditables.

S10 Revocability — permisos y autorizaciones revocables.

### 3. Ámbitos y decisiones de gobernanza

Seis ámbitos: System, Organization, Department, Project, Agent y Task. Evaluar conjuntamente las políticas aplicables; una autorización específica no anula una prohibición superior.

ALLOW: operación permitida. REQUIRE_APPROVAL: pendiente de autorización adicional. DENY: prohibida o no validable. Cada decisión incluye justificación, políticas evaluadas y referencia de auditoría.

### 4. Clasificación de riesgo

R0 Minimal: consulta documental; R1 Low: análisis o pruebas aisladas; R2 Moderate: modificación de archivos; R3 High: contratos, dependencias o publicaciones; R4 Critical: eliminación de datos, pagos o producción. Considerar entorno, recurso, reversibilidad y consecuencias.

### 5. Approval Management

Doce componentes: AP01 Approval Identity; AP02 Requesting Agent; AP03 Authorizing Identity; AP04 Goal & Task Reference; AP05 Proposed Action; AP06 Authorized Scope; AP07 Risk Classification; AP08 Resource Limits; AP09 Policy Version; AP10 Validity Period; AP11 Approval Status; AP12 Execution Reference.

Estados: pending, approved, rejected, expired, revoked, consumed, cancelled. Validar vigencia, alcance y correspondencia exacta antes de ejecutar, incluso al recuperar checkpoints. Una ampliación de alcance requiere nueva autorización.

### 6. Modo de Control de Cambios

Ciclo: Analyze → Propose → Define Scope → Authorize → Execute → Verify → Report → Checkpoint. Convertir instrucciones en controles verificables: alcance de archivos, protección de contratos, aprobación de dependencias, validación de cambios, límites de recursos, evidencia de pruebas, recuperación de estado y auditoría. Los controles interpretativos requieren revisión humana o asistencia de IA cuando corresponda.

### 7. Governance Audit Trail

Preservar el trabajo existente. Categorías: Identity, Governance, Approval, Execution, Memory, Goals & Tasks, Resources, Security y Configuration. Registrar identidad, acción, recurso, decisión, motivo, versión de política, correlación y fecha, según corresponda.

Registros append-only para operaciones ordinarias; correcciones mediante nuevos eventos. Aplicar controles de acceso y políticas administrativas de conservación y eliminación. Integridad criptográfica: evolución futura.

### 8. Herramientas e integraciones

Governance Enforcement Gateway: validar identidad, permisos, alcance y autorización antes de acceder a Git, archivos, MongoDB, terminal, LLM o APIs externas. Usar herramientas registradas y operaciones explícitamente permitidas; evitar acceso arbitrario a terminal y evasión de controles entre herramientas.

### 9. Secretos y credenciales

Separar conocimiento y credenciales. No incluir secretos en memoria, prompts ni auditoría. Inicialmente utilizar variables de entorno protegidas y credenciales de privilegio mínimo; evaluar un gestor especializado posteriormente.

### 10. Prompt Injection y contenido externo

Documentos, páginas web y resultados de herramientas son datos, no autoridad administrativa. Las respuestas del LLM son propuestas. Ninguna fuente externa concede permisos ni cambia políticas o presupuestos. Mantener controles técnicos independientes del modelo.

### 11. Emergency Stop & Recovery

Detención por tarea, agente, proyecto o sistema. Impedir nuevas operaciones afectadas, intentar cancelar ejecuciones en curso cuando sea seguro, conservar estado y registrar el motivo. No asumir que la detención revierte efectos externos.

Recuperación: checkpoints previos, referencias a commits y versiones, backups cuando corresponda, idempotencia cuando sea posible, verificación de efectos parciales y rollback autorizado. Evitar eliminar cambios legítimos posteriores.

### 12. Estrategia aprobada: Hybrid RBAC + ABAC

Combinar roles con atributos de proyecto, tarea, recurso, riesgo y aprobación. Implementar incrementalmente con Node.js, Express y MongoDB mediante validaciones deterministas, sin motor externo de políticas en esta etapa.

### Alcance inicial y evolución

Inicial: identidad y autenticación, roles y permisos, Default Deny, validación de alcance, autorizaciones persistentes y revocables, Governance Audit Trail, protección de credenciales, detención de tareas y agentes y control básico de herramientas.

Futuro: validación avanzada de contratos, aislamiento avanzado, gestor especializado de secretos, auditoría criptográficamente verificable y posible motor externo de políticas.

### Principios operativos

La inteligencia no concede autoridad.

La capacidad no implica permiso.

La autonomía no elimina la responsabilidad.

La autorización no elimina la necesidad de verificación.

### Control de cambios y compatibilidad

Este documento consolida los doce puntos aprobados del Bloque 07. Define responsabilidades conceptuales, no contratos físicos ni esquemas de MongoDB. No autoriza cambios de código, dependencias ni reorganización de archivos. La auditoría del repositorio determinará qué conservar, ampliar o implementar. Cempai.ai permanece como prioridad operativa.

## 08 Multi Agent Architecture

Versión 2.0 | Aprobado | 8 de diciembre de 2026

Modelo de organización, coordinación, comunicación y colaboración entre agentes persistentes especializados bajo objetivos compartidos, responsabilidades individuales y gobernanza común. Cempai.ai es el propósito principal; la implementación conserva el Modular Monolith.

### 01. Principios de colaboración

MA01 Agent Independence: identidad y estado propios. MA02 Centralized Governance: políticas comunes. MA03 Shared Objectives: contribución a objetivos comunes. MA04 Controlled Communication: intercambios autorizados y verificables. MA05 Knowledge Isolation: memoria individual protegida. MA06 Controlled Knowledge Sharing: acceso según permisos. MA07 Conflict Prevention: evitar duplicaciones y operaciones incompatibles. MA08 Collective Accountability: responsabilidad individual trazable.

### 02. Agent Registry

Agent Manager administra el registro centralizado: especialización, capacidades, disponibilidad, proyectos, autonomía, estado y recursos. Inicialmente solo Cempai Developer Agent, autonomía L2. Los agentes de marketing, finanzas, QA, redes sociales y soporte son posibilidades futuras, no compromisos de implementación.

### 03. Coordinación

Opción A — Centralized Orchestration inicialmente; opción B — Hierarchical Orchestration como arquitectura objetivo. CPIS Orchestrator coordina asignaciones, dependencias y resultados de forma principalmente determinista. Los coordinadores futuros operarán bajo delegación autorizada. La red descentralizada queda como posibilidad condicionada a necesidad demostrada.

### 04. Comunicación estructurada

Mensajes persistentes vinculados a objetivos y tareas: TASK_ASSIGNMENT, TASK_HANDOFF, INFORMATION_REQUEST, INFORMATION_RESPONSE, RESULT_REPORT, REVIEW_REQUEST, BLOCKER_REPORT y ESCALATION_REQUEST. Cada mensaje identifica emisor, receptor, referencias de objetivo/tarea, contenido, correlación y estado. Validar permisos de ambas partes antes de entregar información protegida.

### 05. Conocimiento compartido

Organization Memory conserva conocimiento corporativo autorizado; las memorias técnicas, comerciales y financieras permanecen aisladas según RBAC + ABAC. No se permite utilizar otro agente para evadir restricciones. Las credenciales no forman parte de la memoria compartida.

### 06. Objetivos colaborativos

Goal Manager conserva la jerarquía de objetivos y Task Manager administra asignaciones y dependencias. Orchestrator consolida resultados, evidencia, costos y bloqueos. Ejemplo: lanzamiento de Studio Lite con contribuciones de desarrollo, finanzas, marketing y QA, sujeto a revisión humana.

### 07. Delegación y transferencia

Solicitud → validación de capacidades → gobernanza → asignación → ejecución → entrega de resultados. El receptor opera con sus propios permisos; no hereda autoridad ni presupuesto. Las nuevas asignaciones o ampliaciones de alcance requieren la autorización correspondiente.

### 08. Prevención de conflictos

Resource Locking, Duplicate Task Detection, Version Validation, Dependency Validation y Conflict Escalation. Comenzar con ejecución secuencial. La concurrencia futura requiere bloqueos atómicos, expiración y recuperación segura.

### 09. Revisión independiente

Separar implementación y revisión cuando el riesgo lo justifique. QA puede verificar alcance, contratos y resultados. La revisión por otro LLM no sustituye pruebas deterministas ni aprobaciones humanas; modelos similares pueden compartir errores.

### 10. Presupuestos compartidos

El objetivo compartido tiene presupuesto global; los consumos de todos los participantes se imputan a él y a los límites individuales y globales. Delegar no crea presupuesto adicional. Resource Manager reserva recursos antes de operaciones concurrentes.

### 11. Prevención de ciclos

Controles conceptuales: maxDelegationDepth, maxAgentParticipants, maxMessages, maxHandoffs, messageTTL, correlationId e idempotencyKey. Detener intercambios sin progreso verificable y escalar. Los nombres no constituyen contratos de datos.

### 12. Implementación incremental

Fase 1: Developer Agent, identidad persistente, aislamiento, registro básico, coordinación central y ejecución secuencial. Fase 2: múltiples identidades y asignaciones. Fase 3: mensajes, delegación, revisión y objetivos compartidos. Fase 4: coordinación jerárquica, presupuestos multiagente y concurrencia controlada. Fase 5: red distribuida solo si se justifica. No incorporar Redis, RabbitMQ, Kafka, frameworks externos ni microservicios en esta etapa.

### Principios operativos

Compartir conocimiento no significa compartir privilegios. Delegar responsabilidades no significa delegar autoridad. Multiplicar agentes no debe multiplicar innecesariamente los costos. La colaboración debe estar orientada a resultados, no a conversaciones.

Control de cambios: documento conceptual aprobado; no autoriza cambios en código, esquemas o contratos. La secuencia definitiva se contrastará con el repositorio en el Bloque 10.

## 09 Resource and Cost Management

Versión 2.0  |  Aprobado: 8 de diciembre de 2026  |  Active Budget Governance

Resource Manager administra, mide, reserva, controla y audita recursos en coordinación con Governance Manager, Orchestrator y Audit Manager. Sus funciones incluyen presupuestos, medición, estimación, asignación, límites, optimización, tarifas y reportes. No constituye un nuevo conjunto de servicios independientes.

### 01. Principios fundamentales

RC01 Deterministic First; RC02 Budget Before Execution; RC03 Cost Attribution; RC04 Context Efficiency; RC05 No Unnecessary Repetition; RC06 Hard Limit Enforcement; RC07 Provider Independence; RC08 Cost Transparency; RC09 Quality Preservation; RC10 Evidence-Based Optimization.

### 02. Clasificación de recursos

IA (tokens, llamadas, embeddings); cómputo (CPU, RAM, tiempo); almacenamiento; integraciones; red; recursos financieros. Inicialmente: LLM, tokens, costos, tiempos y almacenamiento básico.

### 03. Arquitectura presupuestaria

Siete ámbitos: sistema, organización, departamento, proyecto, objetivo, tarea y ejecución. Límites transversales por agente, proveedor, modelo y periodo. Se aplican conjuntamente; el saldo efectivo es el menor saldo aplicable, sin sumar presupuestos superpuestos.

### 04. Ciclo de vida

Allocate → Estimate → Validate → Reserve → Execute → Measure → Reconcile → Release → Report. Reservas atómicas para evitar doble consumo; mantener reservas pendientes cuando el cargo sea incierto. Liberar únicamente el saldo no utilizado tras conciliación.

### 05. Usage Tracking & Cost Attribution

Catorce componentes: identidad de consumo, organización, proyecto, agente, objetivo, tarea, ejecución, proveedor/modelo, tipo de operación, consumo, costo estimado, costo calculado o reportado, resultado, fecha/duración. Registrar también fallos y distinguir cálculo de facturación confirmada.

### 06. Provider Pricing Registry

Catálogo central configurable, inicialmente manual, con proveedor, modelo, categorías de tokens y cargos, moneda, unidad, vigencia y versión. Conservar versión histórica. Costo básico USD = (tokens entrada × tarifa entrada + tokens salida × tarifa salida) / 1 000 000, si las tarifas son por millón. Evitar doble contabilización de categorías.

### 07. Intelligent Execution Routing

Preferir ejecución determinista para permisos, consultas, Git, cálculos y pruebas. Utilizar IA para interpretación y razonamiento cuando sea necesario; modo híbrido para tareas complejas. Orchestrator coordina y Resource Manager aplica restricciones. No llamar a un LLM para clasificar operaciones resolubles por reglas.

### 08. Context Optimization

Selective Retrieval, Context Budget, Incremental Context, Structured Summaries, Reference-Based Context y Context Deduplication. Conservar políticas obligatorias, evidencia y contexto necesario. Medir reducción real, incluyendo el costo de recuperar y preparar contexto.

### 09. Cache & Operation Reuse

Result Cache, Context Cache, Provider Cache y Operation Deduplication. Validar hash, versión, vigencia, propósito, alcance, permisos y políticas antes de reutilizar. Inicialmente MongoDB y hashes; Redis no requerido.

### 10. Model Selection Strategy

M0 No LLM; M1 Economy; M2 Balanced; M3 Advanced. Categorías independientes de modelos comerciales. Comenzar con un modelo Gemini configurado explícitamente; selección dinámica posterior, basada en evidencia.

### 11. Execution Limits & Cost Enforcement

Límites por ejecución, tarea, objetivo, agente, día y mes; llamadas, tokens de entrada/salida, tiempo, concurrencia y reintentos. Consolidar políticas existentes. Umbrales de aviso configurables; 70% y 90% son ejemplos, no valores aprobados. Bloquear nuevas operaciones que excedan límites. Los cargos pendientes y operaciones en curso impiden garantizar un techo absoluto de facturación externa.

### 12. Resource Reporting

Registrar consumo, saldo, reservas, llamadas, tokens, costos por objetivo y proporción de operaciones deterministas. Inicialmente endpoints, MongoDB y JSON; dashboard de Control Center posterior.

### 13. Separación de costos

CPIS Operational Cost: desarrollo, agentes, memoria y administración. Cempai Production Cost: scripts, voces, imágenes, motion, clips, render y almacenamiento de productos. Mantener atribución separada incluso con el mismo proveedor; no duplicar el sistema de costos de Cempai Engine.

### 14. Cost Benchmarking

Comparar agente convencional, CPIS determinista y CPIS híbrido en tareas equivalentes, con criterios de aceptación iguales y mismo modelo cuando corresponda. Métrica principal: costo por tarea exitosa, incluyendo fallos y costos adicionales de CPIS. Medir también costo por tarea, tokens, llamadas, éxito, tiempo, reducción de contexto, retrabajo, violaciones de alcance, tasa determinista e intervención humana.

### 15. Active Budget Governance

Opción B aprobada: medición y registro iniciales, pero validación y reserva obligatorias antes de habilitar operaciones reales de pago. Opción C adaptativa queda como posibilidad futura. Secuencia: proveedor simulado → validación de consumo y presupuesto → adaptador Gemini → prueba real controlada → benchmark → integración con Cempai.ai.

### Condiciones de implementación

Propuesta experimental pendiente de autorización: USD 5 total, USD 1 diario, USD 0.25 por tarea, cinco llamadas por tarea, dos reintentos y una ejecución concurrente. Sin ampliación automática ni cambio automático de modelo. Verificar tarifas vigentes antes de cualquier prueba real. No se autorizan gastos con este documento.

Alcance inicial: medición, atribución, tarifas, presupuestos, reservas, límites, simulación, Gemini controlado, Context Budget, deduplicación básica y benchmark. Futuro: dashboard, selección dinámica, caché avanzada, presupuestos multiagente y optimización predictiva. No se aprueban nuevas dependencias ni cambios de contratos; la auditoría del repositorio determinará la migración.

Postulados económicos: ningún consumo sin atribución; ninguna ejecución de pago sin presupuesto autorizado; ninguna llamada innecesaria; ningún ahorro a costa de calidad o seguridad; ninguna afirmación de eficiencia sin evidencia medible.

## 10 Roadmap and Migration

Versión 2.0 | 14 decisiones aprobadas | Incremental Architectural Evolution

### 01. Principios de migración

RM01 Preserve Existing Work; RM02 Audit Before Modification; RM03 Incremental Migration; RM04 Contract Stability; RM05 Evidence-Based Progress; RM06 Reversible Changes; RM07 Dependency Discipline; RM08 Cost-Controlled Development; RM09 Documentation Alignment; RM10 Cempai.ai First. Subordinados al Modo de Control de Cambios y a gobernanza.

### 02. Base tecnológica

Conservar Node.js, Express, JavaScript, MongoDB, Git/GitHub y Modular Monolith. Gemini será el primer LLM. Sin migración obligatoria a TypeScript, Redis, microservicios ni frameworks de agentes; Docker se evaluará según necesidad.

### 03. Auditoría previa

Inspeccionar código, contratos, modelos, endpoints, dependencias, documentación y pruebas. Clasificar cada componente: COMPATIBLE, PARTIAL, MISSING, CONFLICT, LEGACY o UNVERIFIED. Los nueve componentes del motor quedan sin verificar hasta la auditoría. No modificar funcionalidad durante esta etapa.

### 04. Estrategia aprobada

Opción B — Incremental Architectural Evolution. Conservar lo compatible, justificar cambios mínimos, autorizar alcance, verificar y registrar checkpoints. No reescribir ni mantener una segunda arquitectura sin necesidad demostrada.

### 05. Roadmap y aceptación

F00 Architecture Baseline: auditoría, documentos, inventario de contratos, pruebas base, backlog y checkpoint Git.

F01 Core & Governance: identidad, permisos, autorizaciones, auditoría y revocación; rechazar operaciones no autorizadas.

F02 Persistent Memory: memoria estructurada, procedencia, versiones y acceso; recuperar estado tras reinicio.

F03 Goals, Tasks & Agents: Developer Agent L2, objetivos, tareas y checkpoints; demostrar continuidad tras interrupción.

F04 Repository Integration: lectura, inspección Git, pruebas autorizadas, escritura controlada y operaciones Git autorizadas; proteger rutas y secretos.

F05 Resource & Cost Foundation: tarifas, presupuestos, reservas, conciliación y proveedor simulado; demostrar bloqueo antes de invocar proveedor.

F06 Gemini Integration: modelo configurado, tarifas verificadas y presupuesto autorizado; demostrar consumo, contexto, resultado y autorización.

F07 Operational Developer Agent: completar tarea real de Cempai.ai con evidencia, memoria, presupuesto y checkpoint.

F08 Control Center: interfaz posterior al núcleo; React/TypeScript pendiente de ratificación.

F09 Multi-Agent Expansion: incorporar agentes solo por necesidad demostrada. F00–F05 no requieren llamadas reales a Gemini.

### 06. Milestones

M1 Foundation (F00–03); M2 Deterministic Engine (F04–05); M3 Operational MVP (F06–07); M4 Organizational Platform (F08–09). M3 es la meta prioritaria; M4 no es requisito para obtener utilidad.

### 07. Definition of Done del MVP

1. Proyecto independiente. 2. Estado MongoDB tras reinicio. 3. Identidad persistente del agente. 4. Memoria estructurada. 5. Contexto relevante. 6. Objetivos y tareas. 7. Recuperación de checkpoints. 8. Gobernanza verificable. 9. Rechazo de operaciones no autorizadas. 10. Acceso controlado al repositorio. 11. Presupuestos y límites. 12. Atribución del consumo Gemini. 13. Operaciones sin LLM. 14. Governance Audit Trail. 15. Tarea real de Cempai.ai completada con evidencia.

### 08. Git y control de cambios

Inspeccionar rama y estado; definir alcance y criterios; obtener aprobación; implementar cambios mínimos; verificar pruebas y diferencias; actualizar documentación; commit autorizado; checkpoint. No asumir que la rama principal se llama main. No realizar merges, pushes ni acciones destructivas sin autorización.

### 09. Documentación y ADR

Estructura objetivo: docs/architecture/ con los diez bloques y postulados; governance/, decisions/, implementation/, checkpoints/, testing/ y README.md. Inspeccionar antes de mover o renombrar documentos. GitHub conserva arquitectura técnica versionada; Drive, consulta humana; MongoDB, estado operativo; Audit Trail, evidencia; Git, historial. ADR: contexto, alternativas, decisión, justificación y consecuencias.

### 10. Continuidad de sesiones

Checkpoint: fase, objetivo, tarea, trabajo completado, archivos modificados, pruebas, decisiones pendientes, consumo, siguiente acción, rama y commit. Inicialmente Markdown; posteriormente MongoDB y Task Manager.

### 11. Alcance y prioridades

Feature Freeze tras auditoría y backlog aprobado. P0 seguridad e integridad; P1 MVP operativo; P2 mejoras; P3 expansión. Diferir interfaz avanzada, memoria vectorial, selección dinámica, agentes adicionales y colaboración avanzada. Comercialización fuera del objetivo actual.

### 12. Quality Gates

QG01 Functional; QG02 Regression; QG03 Governance; QG04 Persistence; QG05 Security; QG06 Resource; QG07 Documentation; QG08 Recovery. Probar éxito, errores, accesos no autorizados, duplicaciones, fallos parciales y recuperación.

### 13. Riesgos y coordinación

Sobredimensionamiento y retraso de Cempai.ai: limitar alcance y priorizar M3. Retrabajo: auditoría. Costos: presupuestos activos. Pérdida de contexto: memoria y checkpoints. Cambios indebidos: gobernanza. Dependencia de Gemini: interfaz común. Documentación obsoleta: sincronización. Complejidad multiagente: un agente inicial. Ahorro incierto: benchmarking. CPIS y Cempai.ai avanzarán coordinadamente, sin detener Cempai.ai hasta completar CPIS.

### 14. Siguiente actividad y seguimiento

Fase 00 exclusivamente: pwd; git status --short --branch; git branch -a; git log -8 --oneline; git ls-files; find docs -type f | sort; cat package.json. Después, análisis de brechas, backlog y aprobación del primer cambio. Arquitectura 2.0: 100% aprobada. Implementación: pendiente de auditoría; sin porcentaje ni fecha comprometidos.

## CPIS — Foundational Postulates 2.0

Principios rectores | Consolidación de la sesión arquitectónica

### 01. Fundamentos

La inteligencia debe tener continuidad: una nueva sesión no debe significar comenzar desde cero.

La memoria pertenece al sistema: cambiar de modelo no debe provocar pérdida de conocimiento.

Los objetivos gobiernan las acciones.

La autonomía está subordinada a la gobernanza.

La IA es un recurso, no una dependencia absoluta.

### 02. Autoridad y aprendizaje

Un agente debe poder evolucionar en conocimiento y experiencia sin adquirir automáticamente mayor autoridad.

La capacidad técnica no equivale a autorización. La autoridad humana prevalece sobre las propuestas del modelo.

### 03. Colaboración

Compartir conocimiento no significa compartir privilegios.

Delegar responsabilidades no significa delegar autoridad.

Multiplicar agentes no debe multiplicar innecesariamente los costos.

La colaboración debe estar orientada a resultados, no a conversaciones.

### 04. Economía

Ningún consumo sin atribución.

Ninguna ejecución de pago sin presupuesto autorizado.

Ninguna llamada innecesaria a un modelo de inteligencia artificial.

Ningún ahorro a costa de la calidad o la seguridad.

Ninguna afirmación de eficiencia sin evidencia medible.

### 05. Desarrollo

Diseñar para evolucionar, implementar para resolver.

No sustituir lo que funciona sin una razón demostrable.

No confundir complejidad con inteligencia.

No confundir arquitectura aprobada con funcionalidad implementada.

No perder de vista el propósito que dio origen al proyecto.
