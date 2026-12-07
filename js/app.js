// US BAR EXPERIENCE — lógica de interação e recomendações

const botaoComecar = document.getElementById("comecar");
const telaInicio = document.getElementById("inicio");
const formulario = document.getElementById("formulario");
const botaoGerar = document.getElementById("gerarDrinks");
const mensagem = document.getElementById("mensagem");
const resultado = document.getElementById("resultado");
const blocoBases = document.getElementById("blocoBases");

const numeroUSBar = "5534992750188";

// Mantém apenas uma abertura visível e controla a tela inicial.
if (botaoComecar && telaInicio && formulario) {
    botaoComecar.addEventListener("click", function () {
        telaInicio.hidden = true;
        formulario.hidden = false;
        document.body.classList.add("experiencia-ativa");
        window.scrollTo({ top: 0, behavior: "smooth" });
    });
}

// A escolha "somente sem álcool" não precisa de base alcoólica.
function atualizarVisibilidadeBases() {
    const escolhaAlcool = document.querySelector('input[name="alcool"]:checked');
    const somenteSemAlcool = escolhaAlcool && escolhaAlcool.value === "sem_alcool";

    // A pessoa escolhe o tipo de bebida primeiro. As bases só aparecem
    // quando a escolha inclui drinks alcoólicos.
    blocoBases.hidden = !escolhaAlcool || Boolean(somenteSemAlcool);

    if (somenteSemAlcool) {
        document.querySelectorAll('input[name="base"]').forEach(function (campo) {
            campo.checked = false;
        });
    }
}

document.querySelectorAll('input[name="alcool"]').forEach(function (campo) {
    campo.addEventListener("change", atualizarVisibilidadeBases);
});

// Mantém a etapa de bases oculta até a escolha do tipo de bebida.
atualizarVisibilidadeBases();

function abrirWhatsApp(texto) {
    const link = "https://wa.me/" + numeroUSBar + "?text=" + encodeURIComponent(texto);
    window.open(link, "_blank", "noopener,noreferrer");
}

function criarBotaoWhatsApp(texto, classeExtra) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = classeExtra || "botao-whatsapp-card";
    botao.textContent = "Conversar com o US Bar pelo WhatsApp";
    botao.addEventListener("click", function () {
        abrirWhatsApp(texto);
    });
    return botao;
}

function criarCardEstado(titulo, texto, mensagemWhatsApp) {
    const card = document.createElement("section");
    card.className = "card-estado";

    const cabecalho = document.createElement("h3");
    cabecalho.textContent = titulo;

    const descricao = document.createElement("p");
    descricao.textContent = texto;

    card.appendChild(cabecalho);
    card.appendChild(descricao);
    card.appendChild(criarBotaoWhatsApp(mensagemWhatsApp));

    return card;
}

botaoGerar.addEventListener("click", async function () {
    const nome = document.getElementById("nome").value.trim();
    const evento = document.getElementById("evento").value;
    const convidados = document.getElementById("convidados").value;
    const data = document.getElementById("dataEvento").value;

    const listaBases = Array.from(
        document.querySelectorAll('input[name="base"]:checked')
    ).map(function (item) {
        return item.value;
    });

    const listaSabores = Array.from(
        document.querySelectorAll('input[name="sabor"]:checked')
    ).map(function (item) {
        return item.value;
    });

    const alcool = document.querySelector('input[name="alcool"]:checked');
    const tipoAlcool = alcool ? alcool.value : "";

    resultado.innerHTML = "";
    mensagem.textContent = "";

    const precisaDeBase = tipoAlcool !== "sem_alcool";

    if (
        !nome ||
        !evento ||
        !convidados ||
        Number(convidados) < 1 ||
        !data ||
        (precisaDeBase && listaBases.length === 0) ||
        listaSabores.length === 0 ||
        !tipoAlcool
    ) {
        mensagem.textContent = "Por favor, preencha todas as informações obrigatórias.";
        return;
    }

    mensagem.textContent = "Preferências recebidas! Vamos encontrar seus drinks, " + nome + ".";

    const elegiveis = drinks
        .filter(function (drink) {
            const combinaBase = !drink.alcoolico || !precisaDeBase ||
                listaBases.includes(drink.base);

            const combinaAlcool =
                tipoAlcool === "ambos" ||
                (tipoAlcool === "alcoolico" && drink.alcoolico === true) ||
                (tipoAlcool === "sem_alcool" && drink.alcoolico === false);

            return drink.disponivel && combinaBase && combinaAlcool;
        })
        .map(function (drink) {
            const saboresCompativeis = drink.sabores.filter(function (sabor) {
                return listaSabores.includes(sabor);
            });

            return { ...drink, pontuacao: saboresCompativeis.length };
        })
        .filter(function (drink) {
            return drink.pontuacao > 0;
        })
        .sort(function (a, b) {
            return b.pontuacao - a.pontuacao;
        });

    const grupos = [];

    if (tipoAlcool === "sem_alcool") {
        grupos.push({
            base: "Sem álcool",
            drinks: elegiveis.filter(function (drink) {
                return drink.alcoolico === false;
            })
        });
    } else {
        listaBases.forEach(function (baseSelecionada) {
            grupos.push({
                base: baseSelecionada,
                drinks: elegiveis.filter(function (drink) {
                    return drink.alcoolico && drink.base === baseSelecionada;
                })
            });
        });

        if (tipoAlcool === "ambos") {
            grupos.push({
                base: "Sem álcool",
                drinks: elegiveis.filter(function (drink) {
                    return drink.alcoolico === false;
                })
            });
        }
    }

    const recomendados = [];
    const posicoes = grupos.map(function () { return 0; });

    while (recomendados.length < 5) {
        let encontrouDrink = false;

        grupos.forEach(function (grupo, indice) {
            const posicao = posicoes[indice];

            if (recomendados.length < 5 && posicao < grupo.drinks.length) {
                recomendados.push(grupo.drinks[posicao]);
                posicoes[indice]++;
                encontrouDrink = true;
            }
        });

        if (!encontrouDrink) break;
    }

    const jaExibidos = new Set(recomendados.map(function (drink) {
        return drink.nome;
    }));

    const preferencia = tipoAlcool === "alcoolico"
        ? "Somente drinks alcoólicos"
        : tipoAlcool === "sem_alcool"
            ? "Somente drinks sem álcool"
            : "Drinks alcoólicos e sem álcool";

    const dataFormatada = data.split("-").reverse().join("/");
    const basesParaWhatsApp = precisaDeBase ? listaBases.join(", ") : "Não se aplica (somente sem álcool)";

    function montarMensagemWhatsApp(semCompatibilidade = false) {
        // Quando não houver opções, envia somente os dados básicos do evento
        // e, em seguida, a frase de atendimento definida para o US Bar.
        if (semCompatibilidade) {
            return "*INFORMAÇÕES DO EVENTO*\n" +
                "Nome: " + nome + "\n" +
                "Tipo: " + evento + "\n" +
                "Data: " + dataFormatada + "\n" +
                "Quantidade de convidados: " + convidados + "\n\n" +
                "Olá, US Bar! Preenchi o formulário de experiência, mas não encontrei drinks compatíveis com minhas preferências. Gostaria de ajuda para encontrar opções.";
        }

        const nomesDrinks = recomendados.map(function (drink) {
            return drink.nome;
        });

        return "Olá, US Bar! Gostaria de conhecer melhor a experiência para meu evento.\n\n" +
            "*INFORMAÇÕES DO EVENTO*\n" +
            "Nome: " + nome + "\n" +
            "Evento: " + evento + "\n" +
            "Convidados: " + convidados + "\n" +
            "Data: " + dataFormatada + "\n\n" +
            "*MINHAS PREFERÊNCIAS*\n" +
            "Bases: " + basesParaWhatsApp + "\n" +
            "Sabores: " + listaSabores.join(", ") + "\n" +
            "Preferência: " + preferencia + "\n\n" +
            "*DRINKS RECOMENDADOS*\n" +
            (nomesDrinks.length ? nomesDrinks.join("\n") : "Nenhum drink compatível encontrado.") +
            "\n\nGostaria de conversar sobre essas opções!";
    }

    function criarCard(drink, indice) {
        const item = document.createElement("article");
        item.className = "card-drink";

        const titulo = document.createElement("h3");
        titulo.textContent = drink.nome;
        item.appendChild(titulo);

        const base = document.createElement("p");
        base.textContent = "Base: " + drink.base;
        item.appendChild(base);

        const descricao = document.createElement("p");
        descricao.textContent = drink.descricao;
        item.appendChild(descricao);

        (drink.alergenicos || []).forEach(function (alergenico) {
            const badge = document.createElement("span");
            badge.className = "badge-drink";
            badge.textContent = "Contém " + alergenico;
            item.appendChild(badge);
        });

        (drink.caracteristicas || []).forEach(function (caracteristica) {
            const badge = document.createElement("span");
            badge.className = "badge-drink";
            badge.textContent = caracteristica;
            item.appendChild(badge);
        });

        const botaoTrocar = document.createElement("button");
        botaoTrocar.type = "button";
        botaoTrocar.className = "botao-trocar";
        botaoTrocar.textContent = "Não gostei, sugerir outro";

        botaoTrocar.addEventListener("click", function () {
            const drinkAtual = recomendados[indice];

            const alternativas = elegiveis.filter(function (opcao) {
                return opcao.base === drinkAtual.base &&
                    opcao.alcoolico === drinkAtual.alcoolico &&
                    opcao.pontuacao > 0 &&
                    !jaExibidos.has(opcao.nome);
            });

            if (alternativas.length === 0) {
                botaoTrocar.disabled = true;
                botaoTrocar.textContent = "Não há mais opções nesta seleção";

                const aviso = document.createElement("p");
                aviso.className = "aviso-esgotado";
                aviso.textContent = "Você já conheceu todas as opções compatíveis com essa preferência. Nossa equipe pode ajudar a explorar outras possibilidades.";
                item.appendChild(aviso);

                item.appendChild(criarBotaoWhatsApp(
                    montarMensagemWhatsApp(true)
                ));
                return;
            }

            const novoDrink = alternativas[0];
            jaExibidos.add(novoDrink.nome);
            recomendados[indice] = novoDrink;
            item.replaceWith(criarCard(novoDrink, indice));
            mensagem.textContent = "Pronto! Encontramos outra sugestão para você.";
        });

        item.appendChild(botaoTrocar);
        return item;
    }


    // Envia os dados do formulário para a Gestão por uma RPC pública restrita.
    // A função no banco fixa a origem e valida os campos; o site não recebe acesso direto à tabela.
    const observacoesLead = [
        "Preferência: " + preferencia,
        "Bases: " + basesParaWhatsApp,
        "Sabores: " + listaSabores.join(", "),
        "Drinks sugeridos: " + (recomendados.map(function (drink) { return drink.nome; }).join(", ") || "Nenhum compatível")
    ].join("\n").slice(0, 1800);
    botaoGerar.disabled = true;
    let envioLead = { error: new Error("Integração pública não configurada.") };
    try {
        if (window.usbarPublicSupabase) {
            envioLead = await window.usbarPublicSupabase.rpc("usbar_site_criar_lead", {
                p_nome_contato: nome,
                p_tipo_evento: evento,
                p_data_evento: data,
                p_quantidade_convidados: Number(convidados),
                p_observacoes: observacoesLead
            });
        }
    } catch (error) {
        envioLead = { error: error };
    } finally {
        botaoGerar.disabled = false;
    }
    if (envioLead.error) {
        console.error("Cadastro de lead Experience:", envioLead.error);
        mensagem.textContent = "Não foi possível registrar seus dados automaticamente. Você ainda pode falar com nossa equipe pelo WhatsApp.";
    } else {
        mensagem.textContent = "Suas preferências foram registradas! Nossa equipe poderá dar continuidade ao atendimento.";
    }

    if (recomendados.length === 0) {
        resultado.appendChild(criarCardEstado(
            "Vamos encontrar outra possibilidade?",
            "Ainda não encontramos uma combinação com essas preferências. Nossa equipe pode ajudar a adaptar a experiência ao seu gosto.",
            montarMensagemWhatsApp(true)
        ));
        return;
    }

    recomendados.forEach(function (drink, indice) {
        resultado.appendChild(criarCard(drink, indice));
    });

    resultado.appendChild(criarBotaoWhatsApp(
        montarMensagemWhatsApp(),
        ""
    ));
});
