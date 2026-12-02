import {
  All,
  Controller,
  Get,
  NotFoundException,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { RolesGuard } from '../../infrastructure/security/roles.guard';
import { Roles } from '../../infrastructure/security/roles.decorator';
import { Role } from '../../domain/roles/role.enum';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../../infrastructure/security/jwt-auth.guard';
import {
  MAX_PROXY_PAYLOAD_BYTES,
  ProxyService,
  type ProxyRequest,
} from '../../application/services/proxy.service';

@ApiExcludeController()
@Controller()
export class ProxyController {
  constructor(private readonly proxyService: ProxyService) {}

  // Issue #325: edición del perfil propio, cambio de contraseña y gestión de avatar (usuario autenticado)
  @Patch('usuarios/me')
  @UseGuards(JwtAuthGuard)
  async handleActualizarMiPerfilProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  @Patch('usuarios/me/password')
  @UseGuards(JwtAuthGuard)
  async handleCambiarMiPasswordProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  @Post('usuarios/me/avatar')
  @UseGuards(JwtAuthGuard)
  async handleSubirMiAvatarProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  @Get('usuarios/me/avatar')
  @UseGuards(JwtAuthGuard)
  async handleObtenerMiAvatarProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Issue #122: cambio de rol de usuarios - solo Administrador
  @Patch('usuarios/:id/rol')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async handleUsuarioRolProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Issue #117: cambio de estado de incidentes - solo Administrador
  @Patch('incidentes/:id/estado')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async handleIncidentesEstadoProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Issue #124: cambio de prioridad de incidentes - solo Administrador
  @Patch('incidentes/:id/prioridad')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async handleIncidentesPrioridadProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Issue #123: asignación y reasignación de responsables - solo Administrador
  @Patch('incidentes/:id/asignacion')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async handleIncidentesAsignacionProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  @Patch('notificaciones/leidas')
  @UseGuards(JwtAuthGuard)
  async handleMarcarTodasLeidasProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  @Patch('notificaciones/:id/leida')
  @UseGuards(JwtAuthGuard)
  async handleMarcarLeidaProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Issue #114: consultar notificaciones del usuario autenticado
  @Get('notificaciones')
  @UseGuards(JwtAuthGuard)
  async handleMisNotificacionesProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Bloquear rutas internas de auth-usuarios desde el API Gateway público
  @All([
    'usuarios/destinatarios-notificacion',
    'usuarios/destinatarios-notificacion/*',
  ])
  handleRutaInternaUsuariosBloqueada(): never {
    throw new NotFoundException('Ruta no disponible');
  }

  // Rutas generales de autenticación y usuarios
  @All(['auth', 'auth/*', 'usuarios', 'usuarios/*', 'roles', 'roles/*'])
  async handleAuthProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  // Rutas generales de incidentes
  @All([
    'incidentes',
    'incidentes/*',
    'categorias',
    'categorias/*',
    'evidencias',
    'evidencias/*',
  ])
  @UseGuards(JwtAuthGuard, RolesGuard)
  async handleIncidentesProxy(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.forward(req, res);
  }

  private async forward(req: Request, res: Response): Promise<void> {
    const request: ProxyRequest = {
      method: req.method,
      path: req.path,
      query: req.query,
      headers: req.headers,
      body: req.body,
    };

    const method = req.method.toUpperCase();
    const contentType = req.headers['content-type']?.toLowerCase() ?? '';
    const isBinaryOrMultipart =
      contentType.includes('multipart/form-data') ||
      contentType.includes('application/octet-stream') ||
      contentType.startsWith('image/');
    if (
      ['POST', 'PUT', 'PATCH'].includes(method) &&
      isBinaryOrMultipart &&
      !Buffer.isBuffer(req.body)
    ) {
      const body = await this.readRawRequestStream(req);
      if (body === null) {
        request.body = undefined;
        request.payloadTooLarge = true;
      } else {
        request.body = body;
      }
    }

    const response = await this.proxyService.forward(request);
    for (const [name, value] of Object.entries(response.headers ?? {})) {
      res.setHeader(name, value);
    }
    res.status(response.status);
    if (response.contentType.includes('application/json')) {
      res.json(response.body);
    } else {
      res.send(response.body);
    }
  }

  private async readRawRequestStream(req: Request): Promise<Buffer | null> {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > MAX_PROXY_PAYLOAD_BYTES) {
        return null;
      }
      chunks.push(buffer);
    }

    return Buffer.concat(chunks, totalBytes);
  }
}
