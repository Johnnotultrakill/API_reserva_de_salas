const jwt = require('jsonwebtoken');

function autenticar(req, res, next) {
    const cabecalho = req.headers.authorization; 
    //Ele lê o cabeçalho do JWT

    if (!cabecalho || !cabecalho.startsWith('Bearer ')) {
        return res.status(401).send("Faça login para continuar");
        //Se não tiver cabeçalho ou estiver fora do formato JWT dá erro 401 e responde com essa mensagem
    }

    const token = cabecalho.split(' ')[1];//ele tira o cabeçalho do token

    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch (erro) {
        return res.status(401).send("Token inválido ou expirado");
    }
    //Confere a assinatura e a validade se estiver tudo certo devolve o payload que está guardado em req.usuários e o next() libera a proxima rota
}



function apenasAdmin(req, res, next) {
    if (req.usuario.perfil !== 'admin') {
        return res.status(403).send("Acesso restrito");
        //Se o perfil não for admin ele não permite entrar
    }
    next();
}

module.exports = { autenticar, apenasAdmin };
//exporta as funções 