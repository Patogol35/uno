
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import config from '../../config'
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material'

import {
  Activity,
  CheckCircle,
  Cpu,
  Database,
  HardDrive,
  MemoryStick,
  Network,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Terminal,
  Wifi,
  Clock3,
  Gauge,
  ArrowDownToLine,
  ArrowUpFromLine
} from 'lucide-react'

import { LineChart } from '@mui/x-charts/LineChart'

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const api = axios.create({
  baseURL: API,
  timeout: 9000
})

const fmtBytes = (n = 0) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0

  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }

  return `${n.toFixed(i ? 1 : 0)} ${units[i]}`
}

const fmtUptime = (seconds = 0) => {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)

  return `${d}d ${h}h ${m}m`
}

const pctColor = (n) => {
  if (n >= 90) return 'error'
  if (n >= 75) return 'warning'
  return 'success'
}

// ========================================
// TARJETAS DE MÉTRICAS
// ========================================

function MetricCard({
  title,
  value,
  subtitle,
  percent,
  icon: Icon,
  color = '#6d8cff'
}) {
  return (
    <Card className="metric-card">
      <CardContent sx={{ p: 2.3, '&:last-child': { pb: 2.3 } }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Typography color="text.secondary" fontSize={13} fontWeight={600}>
            {title}
          </Typography>

          <Avatar
            sx={{
              bgcolor: `${color}18`,
              color,
              width: 38,
              height: 38
            }}
          >
            <Icon size={19} />
          </Avatar>
        </Stack>

        <Typography
          variant="h4"
          sx={{ mt: 1.6, mb: 0.5, fontSize: { xs: 27, md: 31 } }}
        >
          {value}
        </Typography>

        <Typography color="text.secondary" fontSize={12}>
          {subtitle}
        </Typography>

        {percent !== undefined && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress
              variant="determinate"
              value={Math.min(percent, 100)}
              color={pctColor(percent)}
              sx={{
                height: 6,
                borderRadius: 5,
                bgcolor: 'rgba(255,255,255,.07)'
              }}
            />

            <Stack
              direction="row"
              justifyContent="space-between"
              mt={0.7}
            >
              <Typography fontSize={11} color="text.secondary">
                Utilización
              </Typography>

              <Typography fontSize={11} fontWeight={700}>
                {percent.toFixed(1)}%
              </Typography>
            </Stack>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}

// ========================================
// TÍTULOS DE SECCIÓN
// ========================================

function SectionTitle({ title, detail, action }) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ sm: 'center' }}
      justifyContent="space-between"
      spacing={1}
      mb={1.5}
    >
      <Box>
        <Typography fontWeight={700} fontSize={16}>
          {title}
        </Typography>

        {detail && (
          <Typography color="text.secondary" fontSize={12} mt={0.3}>
            {detail}
          </Typography>
        )}
      </Box>

      {action}
    </Stack>
  )
}

// ========================================
// INFORMACIÓN GENERAL
// ========================================

function Info({ label, value, accent }) {
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
      spacing={1}
    >
      <Typography color="text.secondary" fontSize={12}>
        {label}
      </Typography>

      <Typography
        fontSize={12}
        fontWeight={650}
        color={accent ? 'success.main' : 'text.primary'}
        textAlign="right"
      >
        {value}
      </Typography>
    </Stack>
  )
}

// ========================================
// TRÁFICO DE RED
// ========================================

function Traffic({ icon: Icon, label, value, color }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        flex: 1,
        p: 1.6,
        bgcolor: 'rgba(255,255,255,.015)',
        borderColor: 'rgba(145,160,186,.12)'
      }}
    >
      <Stack direction="row" spacing={1} alignItems="center">
        <Icon size={16} color={color} />

        <Typography color="text.secondary" fontSize={11}>
          {label}
        </Typography>
      </Stack>

      <Typography variant="h5" fontSize={21} mt={1}>
        {value}
      </Typography>
    </Paper>
  )
}

// ========================================
// APLICACIÓN PRINCIPAL
// ========================================

export default function App() {
  const [system, setSystem] = useState(null)
  const [network, setNetwork] = useState(null)
  const [disks, setDisks] = useState([])
  const [processes, setProcesses] = useState([])
  const [services, setServices] = useState([])

  const [health, setHealth] = useState('checking')
  const [error, setError] = useState('')
  const [lastUpdate, setLastUpdate] = useState(null)
  const [loading, setLoading] = useState(true)

  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('cpu')

  const [history, setHistory] = useState([])
  const [traffic, setTraffic] = useState({
    down: 0,
    up: 0
  })

  const previousNetwork = useRef(null)

  // ======================================
  // ACTUALIZACIÓN DE INFORMACIÓN
  // ======================================

  const refresh = useCallback(async (initial = false) => {
    if (initial) {
      setLoading(true)
    }

    try {
      const [s, n, d, p, sv, h] = await Promise.all([
        api.get('/system'),
        api.get('/network'),
        api.get('/disk'),
        api.get('/processes', {
          params: { limit: 30, sort }
        }),
        api.get('/services'),
        api.get('/health')
      ])

      setSystem(s.data)
      setNetwork(n.data)
      setDisks(d.data)

      setProcesses(p.data.items || p.data)
      setServices(sv.data.items || sv.data)

      setHealth(
        h.data.status === 'online' ? 'online' : 'offline'
      )

      setError('')

      setHistory((old) => [
        ...old,
        {
          time: new Date().toLocaleTimeString('es-EC', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          }),
          cpu: s.data.cpu.usage,
          ram: s.data.memory.percent
        }
      ].slice(-20))

      if (previousNetwork.current) {
        const elapsed = Math.max(
          (Date.now() - previousNetwork.current.at) / 1000,
          0.1
        )

        setTraffic({
          down: Math.max(
            0,
            (n.data.bytes_received - previousNetwork.current.received) / elapsed
          ),
          up: Math.max(
            0,
            (n.data.bytes_sent - previousNetwork.current.sent) / elapsed
          )
        })
      }

      previousNetwork.current = {
        received: n.data.bytes_received,
        sent: n.data.bytes_sent,
        at: Date.now()
      }

      setLastUpdate(new Date())

    } catch (e) {
      setHealth('offline')

      setError(
        e.response?.data?.error ||
        'No se pudo conectar con la API. Comprueba que Flask esté ejecutándose.'
      )

    } finally {
      setLoading(false)
    }
  }, [sort])

  // ======================================
  // ACTUALIZACIÓN AUTOMÁTICA
  // ======================================

  useEffect(() => {
    refresh(true)

    const id = setInterval(() => {
      refresh(false)
    }, 5000)

    return () => clearInterval(id)
  }, [refresh])

  // ======================================
  // FILTRADO Y ESTADÍSTICAS
  // ======================================

  const filteredProcesses = useMemo(() => {
    return processes.filter((p) =>
      `${p.name} ${p.username} ${p.pid}`
        .toLowerCase()
        .includes(query.toLowerCase())
    )
  }, [processes, query])

  const activeServices = services.filter(
    (s) => s.active === 'active'
  ).length

  const alerts = system
    ? [
        system.cpu.usage >= 90 && 'Uso de CPU crítico',
        system.memory.percent >= 90 && 'Memoria RAM casi agotada',
        system.disk.percent >= 90 && 'Almacenamiento casi lleno'
      ].filter(Boolean)
    : []

  const host = system?.hostname || 'Servidor'

  // ======================================
  // INTERFAZ
  // ======================================

  return (
    <Box className="app-shell">

      {/* BARRA LATERAL */}

      <Box className="sidebar">

        <Box className="brand">
          <Avatar className="brand-icon">
            <Server size={21} />
          </Avatar>

          <Box>
            <Typography fontWeight={800} fontSize={14}>
              LINUX<span> MONITOR</span>
            </Typography>

            <Typography color="text.secondary" fontSize={10}>
              SERVER MANAGEMENT
            </Typography>
          </Box>
        </Box>

        <Divider
          sx={{
            borderColor: 'rgba(145,160,186,.12)',
            my: 2.5
          }}
        />

        <Typography className="nav-caption">
          MONITORIZACIÓN
        </Typography>

        <Box className="nav-item active">
          <Gauge size={17} /> Dashboard
        </Box>

        <Box className="nav-item">
          <Cpu size={17} /> Recursos del sistema
        </Box>

        <Box className="nav-item">
          <Network size={17} /> Red
        </Box>

        <Box className="nav-item">
          <HardDrive size={17} /> Almacenamiento
        </Box>

        <Box className="nav-item">
          <Terminal size={17} /> Procesos y servicios
        </Box>

        <Box className="sidebar-bottom">
          <Box className="secure">
            <ShieldCheck size={17} />

            <Box>
              <Typography fontSize={12} fontWeight={700}>
                Panel de administración
              </Typography>

              <Typography fontSize={10} color="text.secondary">
                Conexión con API REST
              </Typography>
            </Box>
          </Box>

          <Typography color="text.secondary" fontSize={10} mt={2}>
            LINUX SERVER MONITOR · v1.0
          </Typography>
        </Box>
      </Box>

      {/* CONTENIDO PRINCIPAL */}

      <Box component="main" className="main-content">

        {/* CABECERA */}

        <Stack
          className="topbar"
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Box>
            <Typography color="text.secondary" fontSize={12}>
              Infraestructura / Monitorización
            </Typography>

            <Typography variant="h5" mt={0.4}>
              Dashboard
            </Typography>
          </Box>

          <Stack direction="row" alignItems="center" spacing={1.2}>
            <Chip
              size="small"
              icon={<span className={`status-dot ${health}`} />}
              label={
                health === 'online'
                  ? 'API conectada'
                  : health === 'offline'
                    ? 'API desconectada'
                    : 'Conectando'
              }
              color={
                health === 'online'
                  ? 'success'
                  : health === 'offline'
                    ? 'error'
                    : 'default'
              }
              variant="outlined"
            />

            <Tooltip title="Actualizar métricas">
              <span>
                <IconButton
                  onClick={() => refresh(false)}
                  disabled={loading}
                  className="refresh-button"
                >
                  <RefreshCw size={18} />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        {/* ERRORES Y ALERTAS */}

        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
            {error}

            <Typography component="span" fontSize={12}>
              {' '}URL actual: {API}
            </Typography>
          </Alert>
        )}

        {alerts.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 3 }}>
            {alerts.join(' · ')}
          </Alert>
        )}

        {/* RESUMEN */}

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'end' }}
          mb={2.2}
          spacing={1}
        >
          <Box>
            <Typography
              variant="h4"
              fontSize={{ xs: 25, md: 30 }}
            >
              Resumen del servidor
            </Typography>

            <Typography color="text.secondary" fontSize={13} mt={0.5}>
              Estado y rendimiento de tu infraestructura en tiempo real.
            </Typography>
          </Box>

          <Stack direction="row" alignItems="center" spacing={1}>
            <Avatar
              sx={{
                width: 30,
                height: 30,
                bgcolor: 'rgba(109,140,255,.15)',
                color: 'primary.main'
              }}
            >
              <Server size={15} />
            </Avatar>

            <Box>
              <Typography fontSize={12} fontWeight={700}>
                {host}
              </Typography>

              <Typography color="text.secondary" fontSize={10}>
                {system?.system || 'Sistema'} {system?.release || ''}
              </Typography>
            </Box>
          </Stack>
        </Stack>

        {/* TARJETAS DE MÉTRICAS */}

        <Box className="metric-grid">

          {loading && !system ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton
                key={i}
                variant="rounded"
                height={160}
              />
            ))
          ) : (
            <>
              <MetricCard
                title="CPU"
                value={`${system?.cpu.usage?.toFixed(1) ?? '—'}%`}
                subtitle={`${system?.cpu.cores ?? '—'} núcleos físicos · ${system?.cpu.logical_cores ?? '—'} lógicos`}
                percent={system?.cpu.usage ?? 0}
                icon={Cpu}
                color="#8a9cff"
              />

              <MetricCard
                title="Memoria RAM"
                value={`${system?.memory.percent?.toFixed(1) ?? '—'}%`}
                subtitle={`${fmtBytes(system?.memory.used)} de ${fmtBytes(system?.memory.total)}`}
                percent={system?.memory.percent ?? 0}
                icon={MemoryStick}
                color="#36d6b5"
              />

              <MetricCard
                title="Almacenamiento raíz"
                value={`${system?.disk.percent?.toFixed(1) ?? '—'}%`}
                subtitle={`${fmtBytes(system?.disk.used)} de ${fmtBytes(system?.disk.total)}`}
                percent={system?.disk.percent ?? 0}
                icon={Database}
                color="#f6b94a"
              />

              <MetricCard
                title="Tiempo activo"
                value={fmtUptime(system?.uptime)}
                subtitle={`Arquitectura ${system?.architecture || '—'}`}
                icon={Clock3}
                color="#c08aff"
              />
            </>
          )}

        </Box>

        {/* RENDIMIENTO Y ESTADO */}

        <Box className="content-grid" mt={2.2}>

          <Card>
            <CardContent sx={{ p: 2.3 }}>
              <SectionTitle
                title="Rendimiento del sistema"
                detail="Historial de las últimas 20 mediciones"
                action={
                  <Chip
                    size="small"
                    label="Cada 5 segundos"
                    variant="outlined"
                  />
                }
              />

              {history.length > 1 ? (
                <LineChart
                  height={245}
                  margin={{
                    left: 8,
                    right: 12,
                    top: 12,
                    bottom: 24
                  }}
                  xAxis={[
                    {
                      scaleType: 'point',
                      data: history.map((x) => x.time),
                      tickLabelStyle: {
                        fill: '#91a0ba',
                        fontSize: 10
                      }
                    }
                  ]}
                  yAxis={[
                    {
                      min: 0,
                      max: 100,
                      tickLabelStyle: {
                        fill: '#91a0ba',
                        fontSize: 10
                      }
                    }
                  ]}
                  series={[
                    {
                      data: history.map((x) => x.cpu),
                      label: 'CPU',
                      color: '#8a9cff',
                      curve: 'catmullRom',
                      showMark: false
                    },
                    {
                      data: history.map((x) => x.ram),
                      label: 'RAM',
                      color: '#36d6b5',
                      curve: 'catmullRom',
                      showMark: false
                    }
                  ]}
                  grid={{ horizontal: true }}
                  sx={{
                    '& .MuiChartsAxis-line, & .MuiChartsAxis-tick': {
                      stroke: 'rgba(145,160,186,.15)'
                    },
                    '& .MuiChartsLegend-root': {
                      color: '#91a0ba'
                    }
                  }}
                />
              ) : (
                <Box
                  height={245}
                  display="grid"
                  sx={{ placeItems: 'center' }}
                >
                  <Typography color="text.secondary" fontSize={13}>
                    Recopilando métricas para mostrar el gráfico…
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>

          {/* ESTADO DEL SERVIDOR */}

          <Card>
            <CardContent sx={{ p: 2.3 }}>
              <SectionTitle
                title="Estado del servidor"
                detail="Información general"
              />

              <Stack spacing={1.8} mt={2}>
                <Info label="Nombre del host" value={host} />

                <Info
                  label="Sistema operativo"
                  value={`${system?.system || '—'} ${system?.release || ''}`}
                />

                <Info
                  label="Arquitectura"
                  value={system?.architecture || '—'}
                />

                <Info
                  label="Versión de Python"
                  value={system?.python || '—'}
                />

                <Info
                  label="Núcleos lógicos"
                  value={system?.cpu.logical_cores || '—'}
                />

                <Info
                  label="Servicios activos"
                  value={`${activeServices} / ${services.length}`}
                  accent
                />
              </Stack>

              <Divider
                sx={{
                  my: 2,
                  borderColor: 'rgba(145,160,186,.12)'
                }}
              />

              <Stack direction="row" spacing={1} alignItems="center">
                <CheckCircle size={16} color="#36d6b5" />

                <Typography color="text.secondary" fontSize={11}>
                  API {health === 'online' ? 'operativa' : 'sin conexión'}
                </Typography>
              </Stack>
            </CardContent>
          </Card>

        </Box>

        {/* RED Y ALMACENAMIENTO */}

        <Box className="content-grid" mt={2.2}>

          {/* TRÁFICO DE RED */}

          <Card>
            <CardContent sx={{ p: 2.3 }}>
              <SectionTitle
                title="Tráfico de red"
                detail="Velocidad estimada desde la última actualización"
              />

              <Stack direction="row" spacing={2} mt={2}>
                <Traffic
                  icon={ArrowDownToLine}
                  label="Descarga"
                  value={`${fmtBytes(traffic.down)}/s`}
                  color="#36d6b5"
                />

                <Traffic
                  icon={ArrowUpFromLine}
                  label="Subida"
                  value={`${fmtBytes(traffic.up)}/s`}
                  color="#8a9cff"
                />
              </Stack>

              <Divider
                sx={{
                  my: 2,
                  borderColor: 'rgba(145,160,186,.12)'
                }}
              />

              <Typography fontSize={12} fontWeight={700} mb={1}>
                Interfaces de red
              </Typography>

              {Object.entries(network?.interfaces || {})
                .slice(0, 5)
                .map(([name, data]) => (
                  <Stack
                    key={name}
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    py={0.7}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Wifi size={14} color="#91a0ba" />

                      <Typography fontSize={12}>
                        {name}
                      </Typography>
                    </Stack>

                    <Chip
                      size="small"
                      label={data.is_up ? 'Activa' : 'Inactiva'}
                      color={data.is_up ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </Stack>
                ))}
            </CardContent>
          </Card>

          {/* ALMACENAMIENTO */}

          <Card>
            <CardContent sx={{ p: 2.3 }}>
              <SectionTitle
                title="Almacenamiento"
                detail="Particiones detectadas"
              />

              {disks.length ? (
                disks.slice(0, 5).map((d) => (
                  <Box
                    key={`${d.device}-${d.mountpoint}`}
                    mb={2}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      mb={0.7}
                    >
                      <Typography fontSize={12} fontWeight={650}>
                        {d.mountpoint}
                      </Typography>

                      <Typography fontSize={11} color="text.secondary">
                        {d.percent.toFixed(1)}%
                      </Typography>
                    </Stack>

                    <LinearProgress
                      variant="determinate"
                      value={d.percent}
                      color={pctColor(d.percent)}
                      sx={{
                        height: 7,
                        borderRadius: 5,
                        bgcolor: 'rgba(255,255,255,.07)'
                      }}
                    />

                    <Typography color="text.secondary" fontSize={10} mt={0.6}>
                      {fmtBytes(d.used)} usados · {fmtBytes(d.free)} libres · {d.filesystem}
                    </Typography>
                  </Box>
                ))
              ) : (
                <Typography color="text.secondary" fontSize={12}>
                  No hay particiones disponibles.
                </Typography>
              )}
            </CardContent>
          </Card>

        </Box>

        {/* PROCESOS DEL SISTEMA */}

        <Card sx={{ mt: 2.2 }}>
          <CardContent sx={{ p: 2.3 }}>
            <SectionTitle
              title="Procesos del sistema"
              detail={`${filteredProcesses.length} procesos mostrados`}
              action={
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small"
                    placeholder="Buscar proceso…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Search size={15} />
                        </InputAdornment>
                      )
                    }}
                    sx={{
                      width: { xs: 145, sm: 210 }
                    }}
                  />

                  <Select
                    size="small"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    sx={{ minWidth: 105 }}
                  >
                    <MenuItem value="cpu">CPU</MenuItem>
                    <MenuItem value="memory">Memoria</MenuItem>
                    <MenuItem value="name">Nombre</MenuItem>
                  </Select>
                </Stack>
              }
            />

            <TableContainer sx={{ maxHeight: 330 }}>
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    {[
                      'PID',
                      'Proceso',
                      'Usuario',
                      'CPU',
                      'MEMORIA',
                      'ESTADO'
                    ].map((h) => (
                      <TableCell key={h}>
                        {h}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>

                <TableBody>
                  {filteredProcesses.map((p) => (
                    <TableRow hover key={p.pid}>
                      <TableCell sx={{ color: 'text.secondary' }}>
                        {p.pid}
                      </TableCell>

                      <TableCell sx={{ fontWeight: 650 }}>
                        {p.name}
                      </TableCell>

                      <TableCell>
                        {p.username}
                      </TableCell>

                      <TableCell>
                        <Typography
                          fontSize={12}
                          color={p.cpu >= 50 ? 'warning.main' : 'text.primary'}
                        >
                          {p.cpu.toFixed(1)}%
                        </Typography>
                      </TableCell>

                      <TableCell>
                        {p.memory.toFixed(1)}%
                      </TableCell>

                      <TableCell>
                        <Chip
                          size="small"
                          label={p.status}
                          variant="outlined"
                          color={p.status === 'running' ? 'success' : 'default'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}

                  {!filteredProcesses.length && (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        align="center"
                        sx={{ py: 4, color: 'text.secondary' }}
                      >
                        No se encontraron procesos.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>

        {/* SERVICIOS DE LINUX */}

        <Card sx={{ mt: 2.2, mb: 3 }}>
          <CardContent sx={{ p: 2.3 }}>
            <SectionTitle
              title="Servicios de Linux"
              detail={`${activeServices} servicios activos de ${services.length} detectados`}
            />

            {services.length ? (
              <Box className="service-grid">
                {services.slice(0, 12).map((s) => (
                  <Paper
                    key={s.name}
                    className="service-item"
                    variant="outlined"
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      spacing={1}
                    >
                      <Typography
                        fontSize={12}
                        fontWeight={650}
                        noWrap
                      >
                        {s.name}
                      </Typography>

                      <Box
                        className={`service-dot ${s.active === 'active' ? 'on' : 'off'}`}
                      />
                    </Stack>

                    <Typography color="text.secondary" fontSize={10} mt={0.7}>
                      {s.description || s.sub}
                    </Typography>

                    <Chip
                      size="small"
                      sx={{ mt: 1 }}
                      label={`${s.active} · ${s.sub}`}
                      color={s.active === 'active' ? 'success' : 'default'}
                      variant="outlined"
                    />
                  </Paper>
                ))}
              </Box>
            ) : (
              <Alert severity="info">
                No se pudieron obtener los servicios. Esta función requiere Linux con systemd y permisos de lectura.
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* PIE DE PÁGINA */}

        <Stack
          direction="row"
          justifyContent="space-between"
          pb={2}
          className="footer"
        >
          <Typography color="text.secondary" fontSize={11}>
            Linux Server Monitor · Desarrollado con Flask y React
          </Typography>

          <Typography color="text.secondary" fontSize={11}>
            Última actualización: {lastUpdate?.toLocaleTimeString('es-EC') || '—'}
          </Typography>
        </Stack>

      </Box>
    </Box>
  )
}
