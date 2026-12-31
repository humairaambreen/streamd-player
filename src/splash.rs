//! The start animation: the logo with light travelling around it.

use crate::blur::compile_program;
use eframe::egui::{self, Color32, CornerRadius, PaintCallback, Pos2, Rect, Vec2};
use eframe::egui_glow;
use eframe::glow::{self, HasContext};
use std::sync::Arc;
use std::time::Instant;

const LOGO: &[u8] = include_bytes!("../assets/logo.png");
/// Seconds the light takes to go around once.
const ORBIT: f32 = 6.0;
const FADE_IN: f32 = 0.5;
const HOLD: f32 = 2.6;
const FADE_OUT: f32 = 0.5;

const VERTEX: &str = r#"#version 150 core
const vec2 POS[4] = vec2[4](vec2(-1.0, -1.0), vec2(1.0, -1.0), vec2(-1.0, 1.0), vec2(1.0, 1.0));
out vec2 v_uv;
void main() {
    vec2 p = POS[gl_VertexID];
    v_uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
    gl_Position = vec4(p, 0.0, 1.0);
}
"#;

const FRAGMENT: &str = r#"#version 150 core
in vec2 v_uv;
out vec4 frag_color;
uniform sampler2D u_logo;
uniform float u_angle;
uniform float u_alpha;
void main() {
    vec2 q = v_uv - 0.5;
    vec3 col = texture(u_logo, v_uv).rgb;
    float d = atan(q.y * 1.25, q.x) - u_angle;
    float front = pow(0.5 + 0.5 * cos(d), 6.0);
    float back = pow(0.5 - 0.5 * cos(d), 10.0);
    col *= 0.6 + 0.75 * front + 0.45 * back;
    col += col * col * front * 0.2;
    frag_color = vec4(col * u_alpha, 0.0);
}
"#;

struct Logo {
    program: glow::Program,
    vao: glow::VertexArray,
    texture: glow::Texture,
}

impl Logo {
    fn new(gl: &glow::Context) -> Option<Self> {
        let img = image::load_from_memory_with_format(LOGO, image::ImageFormat::Png).ok()?.to_rgba8();
        // SAFETY: called with the window's context current; the pixels match the size given.
        unsafe {
            let program = compile_program(gl, VERTEX, FRAGMENT)?;
            let vao = gl.create_vertex_array().ok()?;
            let texture = gl.create_texture().ok()?;
            gl.bind_texture(glow::TEXTURE_2D, Some(texture));
            for (key, value) in [
                (glow::TEXTURE_MIN_FILTER, glow::LINEAR_MIPMAP_LINEAR),
                (glow::TEXTURE_MAG_FILTER, glow::LINEAR),
                (glow::TEXTURE_WRAP_S, glow::CLAMP_TO_EDGE),
                (glow::TEXTURE_WRAP_T, glow::CLAMP_TO_EDGE),
            ] {
                gl.tex_parameter_i32(glow::TEXTURE_2D, key, value as i32);
            }
            gl.tex_image_2d(
                glow::TEXTURE_2D,
                0,
                glow::RGBA8 as i32,
                img.width() as i32,
                img.height() as i32,
                0,
                glow::RGBA,
                glow::UNSIGNED_BYTE,
                glow::PixelUnpackData::Slice(Some(img.as_raw())),
            );
            gl.generate_mipmap(glow::TEXTURE_2D);
            Some(Self { program, vao, texture })
        }
    }

    fn paint(&self, gl: &glow::Context, angle: f32, alpha: f32) {
        // SAFETY: the objects were made in this context and live as long as it does.
        unsafe {
            gl.enable(glow::BLEND);
            gl.blend_func(glow::ONE, glow::ONE);
            gl.use_program(Some(self.program));
            gl.bind_vertex_array(Some(self.vao));
            gl.active_texture(glow::TEXTURE0);
            gl.bind_texture(glow::TEXTURE_2D, Some(self.texture));
            gl.uniform_1_i32(gl.get_uniform_location(self.program, "u_logo").as_ref(), 0);
            gl.uniform_1_f32(gl.get_uniform_location(self.program, "u_angle").as_ref(), angle);
            gl.uniform_1_f32(gl.get_uniform_location(self.program, "u_alpha").as_ref(), alpha);
            gl.draw_arrays(glow::TRIANGLE_STRIP, 0, 4);
            gl.bind_vertex_array(None);
            gl.use_program(None);
        }
    }
}

pub struct Splash {
    logo: Arc<Logo>,
    /// Counted from the first frame shown, so a slow start doesn't eat the animation.
    since: Option<Instant>,
}

impl Splash {
    pub fn new(gl: &glow::Context) -> Option<Self> {
        Logo::new(gl).map(|l| Self { logo: Arc::new(l), since: None })
    }

    /// Draws over everything else. Returns `false` once it is over; a click or key ends it early.
    pub fn show(&mut self, ctx: &egui::Context) -> bool {
        let t = self.since.get_or_insert_with(Instant::now).elapsed().as_secs_f32();
        let skip = ctx.input(|i| {
            i.pointer.any_pressed() || i.events.iter().any(|e| matches!(e, egui::Event::Key { pressed: true, .. }))
        });
        if skip || t >= FADE_IN + HOLD + FADE_OUT {
            return false;
        }
        let leaving = ((t - FADE_IN - HOLD) / FADE_OUT).clamp(0.0, 1.0);
        let cover = 1.0 - crate::smoothstep(leaving);
        let alpha = crate::smoothstep(t / FADE_IN) * cover;
        let screen = ctx.screen_rect();
        egui::Area::new("splash".into())
            .order(egui::Order::Tooltip)
            .fixed_pos(Pos2::ZERO)
            .show(ctx, |ui| {
                ui.allocate_rect(screen, egui::Sense::click_and_drag());
                let p = ui.painter();
                p.rect_filled(screen, CornerRadius::ZERO, Color32::from_black_alpha((cover * 255.0) as u8));
                let side = (screen.width().min(screen.height()) * 0.62).min(520.0);
                let logo = self.logo.clone();
                let angle = t / ORBIT * std::f32::consts::TAU;
                p.add(PaintCallback {
                    rect: Rect::from_center_size(screen.center(), Vec2::splat(side)),
                    callback: Arc::new(egui_glow::CallbackFn::new(move |_, painter| {
                        logo.paint(painter.gl(), angle, alpha);
                    })),
                });
            });
        ctx.request_repaint();
        true
    }
}
