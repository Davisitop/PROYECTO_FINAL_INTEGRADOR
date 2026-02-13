import { Component, Output, EventEmitter, Input, OnInit } from '@angular/core';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NotificationService } from '../notification.service';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatSnackBarModule],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.css']
})
export class AuthComponent implements OnInit {
  @Input() isSignIn: boolean = true;
  @Output() close = new EventEmitter<void>();
  @Output() authSuccess = new EventEmitter<any>();

  form!: FormGroup;
  error = '';
  username = '';

  constructor(private authService: AuthService, private notification: NotificationService) {}

  ngOnInit() {
    this.createForm();
  }

  createForm() {
    if (this.isSignIn) {
      // Login: validación simple
      this.form = new FormGroup({
        email: new FormControl('', [Validators.required, Validators.email, Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/)]),
        password: new FormControl('', [Validators.required, Validators.minLength(6), Validators.pattern(/^(?=.*[a-zA-Z])(?=.*[0-9]).+$/)]),
        username: new FormControl('')
      });
    } else {
      // Register: validación más estricta
      this.form = new FormGroup({
        email: new FormControl('', [Validators.required, Validators.email, Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/)]),
        password: new FormControl('', [
          Validators.required,
          Validators.minLength(6),
          Validators.pattern(/^(?=.*[a-zA-Z])(?=.*[0-9]).+$/)
        ]),
        username: new FormControl('', [Validators.required])
      });
    }
  }

  get email() { return this.form.get('email')?.value; }
  get password() { return this.form.get('password')?.value; }

  getFormErrorMessage(): string {
    if (!this.form) return '';
    if (!this.form.invalid) return '';

    const emailCtrl = this.form.get('email');
    const passCtrl = this.form.get('password');
    const userCtrl = this.form.get('username');

    if (emailCtrl?.hasError('required')) return 'Email es requerido';
    if (emailCtrl?.hasError('email')) return 'Email no válido';
    if (passCtrl?.hasError('required')) return 'Contraseña es requerida';
    if (passCtrl?.hasError('minlength')) return 'Contraseña debe tener al menos 6 caracteres';
    if (passCtrl?.hasError('pattern')) return 'Contraseña debe incluir letras y números (ej: Test123)';
    if (userCtrl?.hasError('required')) return 'Username es requerido';

    return 'Corrige los errores del formulario';
  }

  toggleMode() {
    this.isSignIn = !this.isSignIn;
    this.error = '';
    this.createForm();
  }

  closeModal() {
    this.close.emit();
  }

  submit() {
    if (this.form.invalid) {
      this.error = 'Por favor, corrige los errores en el formulario.';
      return;
    }

    this.error = '';
    const { email, password, username } = this.form.value;

    if (this.isSignIn) {
      this.authService.login({ email, password }).subscribe({
        next: (res) => {
          // Guardar sesión en localStorage
          localStorage.setItem('token', res.token);
          localStorage.setItem('configs', JSON.stringify(res.configs || []));
          localStorage.setItem('sessionTimestamp', new Date().getTime().toString());
          
          // Usar el método del servicio para actualizar el usuario
          this.authService.setUser(res.user);
          
          this.notification.show('¡Inicio de sesión exitoso!', 'Cerrar', 3500, {horizontal: 'right', vertical: 'bottom'});
          this.authSuccess.emit(res);
          this.closeModal();
        },
        error: (err) => {
          this.error = err.error.message || 'Error al iniciar sesión.';
        }
      });
    } else {
      // Validación adicional del dominio del email en cliente (formato básico)
      if (!this.isValidEmailDomain(email)) {
        this.error = 'Dominio de email inválido o malformado.';
        return;
      }

      this.authService.register({ username, email, password }).subscribe({
        next: () => {
          this.notification.show('¡Registro exitoso! Ahora puedes iniciar sesión.', 'Cerrar', 3500, {horizontal: 'right', vertical: 'bottom'});
          this.toggleMode();
        },
        error: (err) => {
          this.error = err.error?.message || 'Error al registrarse.';
        }
      });
    }
  }

  // Formato básico de dominio: contiene punto y TLD de al menos 2 caracteres, evita localhost/
  isValidEmailDomain(email: string): boolean {
    try {
      if (!email || typeof email !== 'string') return false;
      const parts = email.split('@');
      if (parts.length !== 2) return false;
      const domain = parts[1].toLowerCase().trim();
      if (domain === 'localhost') return false;
      if (domain.indexOf('.') === -1) return false;
      const tld = domain.split('.').pop() || '';
      if (tld.length < 2) return false;
      // No espacios
      if (/\\s/.test(domain)) return false;
      return true;
    } catch (e) {
      return false;
    }
  }
}
