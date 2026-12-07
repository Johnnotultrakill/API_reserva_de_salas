require('dotenv').config();
//Lê o .env e coloca o JWT_SECRET em process.env

const express = require('express');
//Faz com que o express consiga ler JSON 
const db = require('./banco');
const { autenticar, apenasAdmin } = require('./middleware/auth');

const app = express();
const porta = 3000;

app.use(express.json());
app.use(express.static('public'));

app.use('/auth', require('./routes/auth'));
//Encaixa o router com o prefixo /auth: /registro vira /auth/registro e /login vira /auth/login.

// ---------- SALAS ----------

app.get('/salas', autenticar, (req, res) => {
    db.all("SELECT * FROM salas", [], (erro, linhas) => {
        if (erro) return res.status(500).send("Erro ao consultar salas");
        res.json(linhas);
    });
});

app.get('/salas/:id', autenticar, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).send("Id inválido");

    db.get("SELECT * FROM salas WHERE id = ?", [id], (erro, sala) => {
        if (erro) return res.status(500).send("Erro ao consultar sala");
        if (!sala) return res.status(404).send("Sala não encontrada");
        res.json(sala);
    });
});

app.post('/salas', autenticar, apenasAdmin, (req, res) => {
    const { numero_sala, capacidade, recursos, tipo_sala } = req.body || {};

    const numero = String(numero_sala || "").trim();
    if (!numero) return res.status(400).send("Por favor insira o número da sala");

    const capacidadeNum = Number(capacidade);
    if (!Number.isInteger(capacidadeNum) || capacidadeNum <= 0) {
        return res.status(400).send("A capacidade deve ser um número inteiro maior que zero");
    }

    db.run(
        "INSERT INTO salas (numero_sala, capacidade, recursos, tipo_sala) VALUES (?, ?, ?, ?)",
        [numero, capacidadeNum, recursos, tipo_sala],
        function (erro) {
            if (erro) {
                if (erro.message.includes("UNIQUE")) {
                    return res.status(409).send("Já existe uma sala com esse número");
                }
                return res.status(500).send("Erro ao cadastrar sala");
            }
            res.status(201).json({ id: this.lastID, numero_sala: numero, capacidade: capacidadeNum, recursos, tipo_sala });
        }
    );
});

app.patch('/salas/:id', autenticar, apenasAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).send("Id inválido");

    const { numero_sala, capacidade, recursos, tipo_sala } = req.body || {};
    const campos = [];
    const valores = [];

    if (numero_sala !== undefined) {
        const numero = String(numero_sala).trim();
        if (!numero) return res.status(400).send("Coloque um valor válido");
        campos.push("numero_sala = ?");
        valores.push(numero);
    }
    if (capacidade !== undefined) {
        const capacidadeNum = Number(capacidade);
        if (!Number.isInteger(capacidadeNum) || capacidadeNum <= 0) {
            return res.status(400).send("A capacidade deve ser um número inteiro maior que zero");
        }
        campos.push("capacidade = ?");
        valores.push(capacidadeNum);
    }
    if (recursos !== undefined) {
        campos.push("recursos = ?");
        valores.push(recursos);
    }
    if (tipo_sala !== undefined) {
        campos.push("tipo_sala = ?");
        valores.push(tipo_sala);
    }
    if (campos.length === 0) return res.status(400).send("Envie pelo menos um campo que deseja atualizar");

    valores.push(id);

    db.run(`UPDATE salas SET ${campos.join(", ")} WHERE id = ?`, valores, function (erro) {
        if (erro) {
            if (erro.message.includes("UNIQUE")) return res.status(409).send("Já existe uma sala com esse número");
            return res.status(500).send("Erro ao atualizar sala");
        }
        if (this.changes === 0) return res.status(404).send("Sala não encontrada");
        res.json({ mensagem: "Sala atualizada com sucesso", id });
    });
});

app.delete('/salas/:id', autenticar, apenasAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).send("Id inválido");

    db.get("SELECT COUNT(*) AS total FROM reservas WHERE sala_id = ?", [id], (erroConsulta, resultado) => {
        if (erroConsulta) return res.status(500).send("Erro ao verificar reservas");
        if (resultado.total > 0) {
            return res.status(409).send("Não é possível excluir: a sala possui reservas");
        }

        db.run("DELETE FROM salas WHERE id = ?", [id], function (erro) {
            if (erro) return res.status(500).send("Erro ao excluir a sala");
            if (this.changes === 0) return res.status(404).send("Sala não encontrada");
            res.json({ mensagem: "Sala excluída com sucesso", id });
        });
    });
});

// ---------- RESERVAS ----------

app.post('/reservas', autenticar, (req, res) => {
    const { sala_id, inicio, fim } = req.body || {};

    const salaId = Number(sala_id);
    if (!Number.isInteger(salaId)) return res.status(400).send("sala_id inválido");

    const dataInicio = new Date(inicio);
    const dataFim = new Date(fim);
    if (!inicio || !fim || isNaN(dataInicio) || isNaN(dataFim)) {
        return res.status(400).send("Datas inválidas. Use o formato 2026-10-05T14:00:00");
    }
    if (dataInicio >= dataFim) return res.status(400).send("A data inicial deve ser antes da final");
    if (dataInicio < new Date()) return res.status(400).send("Não é possível Reservar em uma data que já passou");

    const inicioISO = dataInicio.toISOString();
    const fimISO = dataFim.toISOString();

    db.get("SELECT id, ativa FROM salas WHERE id = ?", [salaId], (erroSala, sala) => {
        if (erroSala) return res.status(500).send("Erro ao consultar sala");
        if (!sala) return res.status(404).send("Sala não encontrada");
        if (sala.ativa !== 1) return res.status(409).send("Sala indisponível");

        db.get(
            "SELECT id FROM reservas WHERE sala_id = ? AND inicio < ? AND fim > ?",
            [salaId, fimISO, inicioISO],
            (erroConflito, conflito) => {
                if (erroConflito) return res.status(500).send("Erro ao verificar horário");
                if (conflito) return res.status(409).send("Esse horário já está reservado. Escolha outro.");

                db.run(
                    "INSERT INTO reservas (sala_id, usuario_id, inicio, fim) VALUES (?, ?, ?, ?)",
                    [salaId, req.usuario.id, inicioISO, fimISO],
                    function (erro) {
                        if (erro) return res.status(500).send("Erro ao criar reserva");
                        res.status(201).json({
                            id: this.lastID,
                            sala_id: salaId,
                            usuario_id: req.usuario.id,
                            inicio: inicioISO,
                            fim: fimISO
                        });
                    }
                );
            }
        );
    });
});

app.get('/reservas', autenticar, (req, res) => {
    const { sala_id, data } = req.query;
    const condicoes = [];
    const valores = [];

    if (sala_id !== undefined) {
        const salaId = Number(sala_id);
        if (!Number.isInteger(salaId)) return res.status(400).send("sala_id inválido");
        condicoes.push("reservas.sala_id = ?");
        valores.push(salaId);
    }

    if (data !== undefined) {
        const dia = new Date(`${data}T00:00:00`);
        if (isNaN(dia)) return res.status(400).send("Data inválida. Use o formato 2026-12-10");
        const proximoDia = new Date(dia);
        proximoDia.setDate(proximoDia.getDate() + 1);
        condicoes.push("reservas.inicio < ? AND reservas.fim > ?");
        valores.push(proximoDia.toISOString(), dia.toISOString());
    }

    const where = condicoes.length ? `WHERE ${condicoes.join(" AND ")}` : "";

    db.all(
        `SELECT reservas.id, reservas.sala_id, salas.numero_sala,
                reservas.usuario_id, usuarios.nome AS usuario,
                reservas.inicio, reservas.fim
         FROM reservas
         JOIN salas ON salas.id = reservas.sala_id
         JOIN usuarios ON usuarios.id = reservas.usuario_id
         ${where}
         ORDER BY reservas.inicio`,
        valores,
        (erro, linhas) => {
            if (erro) return res.status(500).send("Erro ao consultar reservas");
            res.json(linhas);
        }
    );
});

app.delete('/reservas/:id', autenticar, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).send("Id inválido");

    db.get("SELECT * FROM reservas WHERE id = ?", [id], (erroBusca, reserva) => {
        if (erroBusca) return res.status(500).send("Erro ao consultar reserva");
        if (!reserva) return res.status(404).send("Reserva não encontrada");
        if (reserva.usuario_id !== req.usuario.id && req.usuario.perfil !== 'admin') {
            return res.status(403).send("Você só pode cancelar suas próprias reservas");
        }

        db.run("DELETE FROM reservas WHERE id = ?", [id], function (erro) {
            if (erro) return res.status(500).send("Erro ao cancelar reserva");
            res.json({ mensagem: "Reserva cancelada com sucesso", id });
        });
    });
});

app.listen(porta, () => {
    console.log(`Servidor rodando em http://localhost:${porta}`);
});
